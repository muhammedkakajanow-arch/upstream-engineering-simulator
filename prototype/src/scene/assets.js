// Textures, sky and model files of the scene (ROADMAP 1e.1). Every material gets its texture slots
// at once, filled with a one-pixel stand-in of a neutral colour; the picture is put into the same
// texture when it arrives. So shader programs are compiled once and the rig is visible without
// waiting for pictures, and a picture that never arrives leaves a plain painted surface.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { fetchAsset, limiter } from '../core/fetchAsset.js';
import { unpackGlb } from '../core/glbPack.js';
import { createKtx2, fill, twin } from '../core/ktx2.js';

const BASE = (import.meta.env && import.meta.env.BASE_URL) || './';
export const assetUrl = (p) => BASE + 'assets3d/' + p;

// mean colours of the CC0 sets, so that surfaces keep their tone when the picture replaces them
const STAND_IN = {
  diff: { paint: '#c9c9c9', container: '#c4c4c2', floor: '#8b8c8a', grating: '#77797a', concrete: '#a39f98', pad: '#a08c6e', ground: '#a98d66' },
  nor: '#8080ff', arm: { default: '#ffb000', floor: '#ff7a80', grating: '#ff8090' },
};
function pixel(color) {
  const c = document.createElement('canvas');
  c.width = c.height = 1;
  const g = c.getContext('2d');
  g.fillStyle = color;
  g.fillRect(0, 0, 1, 1);
  return c;
}

/** Gives the page a chance to react and to draw before the next piece of work. */
export const yieldNow = () => new Promise((resolve) => { setTimeout(resolve, 0); });

/**
 * open(tracker) starts the downloads of one visit to an environment. The surface pictures and the
 * sky are shared by both environments and stay; keep() drops those that the present one never shows.
 */
export function createAssets({ renderer, anisotropy = 1, textureScale = 1 }) {
  const ktx2 = createKtx2({ renderer, scale: textureScale });
  const gltf = new GLTFLoader().setKTX2Loader(ktx2.loader);
  const textures = new Map(); // name -> [THREE.Texture, ...] (one per repeat; the picture itself is on the card once)
  const pictures = new Set(); // names whose picture has arrived
  let skyMap = null;
  let visit = 0;

  /** Texture `name` (for example 'paint_diff'); usable at once. own: a name for a texture that its user moves about. */
  function tex(name, srgb, repeat = 1, own = '') {
    const list = textures.get(name) || [];
    const known = list.find((t) => t.repeat.x === repeat && t.name === own);
    if (known) return known;
    const [set, kind] = name.split('_');
    const color = kind === 'nor' ? STAND_IN.nor : kind === 'arm' ? STAND_IN.arm[set] || STAND_IN.arm.default : STAND_IN.diff[set] || '#999999';
    const t = list.length ? twin(list[0]) : new THREE.Texture(pixel(color));
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat, repeat);
    t.name = own;
    t.anisotropy = anisotropy;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    textures.set(name, [...list, t]);
    return t;
  }

  function parseSky(buf) {
    const d = new RGBELoader().parse(buf);
    const t = new THREE.DataTexture(d.data, d.width, d.height, THREE.RGBAFormat, d.type);
    t.colorSpace = THREE.LinearSRGBColorSpace;
    t.minFilter = t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = false;
    t.flipY = true;
    t.mapping = THREE.EquirectangularReflectionMapping;
    t.needsUpdate = true;
    return t;
  }

  function open(tracker) {
    const mine = ++visit;
    const lane = limiter(4);
    // after the learner went to the other environment nothing of this visit goes on
    const here = (v) => { if (mine !== visit) throw new Error('environment left'); return v; };
    const bytes = (file) => lane(async () => here(await tracker.run(here(file), (onBytes, onRetry) => fetchAsset(assetUrl(file), { onBytes, onRetry }))));
    const had = (file) => tracker.run(file, async () => {});

    /** Fetches one picture, turns it into the format of this graphics card and puts it into its textures. */
    async function picture(name) {
      const file = 'textures/' + name + '.ktx2';
      if (pictures.has(name)) { await had(file); return; }
      const p = here(await ktx2.read(await bytes(file)));
      const list = textures.get(name) || [];
      for (const t of list) t.dispose(); // the size changes; WebGL texture storage is fixed
      for (const t of list) fill(t, p);
      await yieldNow();
      for (const t of list) renderer.initTexture(t);
      pictures.add(name);
    }
    return {
      tex, bytes, picture,
      json: async (file) => JSON.parse(new TextDecoder().decode(await bytes(file))),
      model: async (file, buf = null) => { const b = unpackGlb(new Uint8Array(buf || await bytes(file))).buffer; return here(await gltf.parseAsync(b, assetUrl(file).replace(/[^/]*$/, ''))); },
      async sky(file) {
        if (skyMap) { await had(file); return skyMap; }
        const buf = await bytes(file);
        return (skyMap = parseSky(buf));
      },
    };
  }

  return {
    tex, open,
    /** Which kind of compressed pictures this graphics card reads (after the first one). */
    get pictures() { return ktx2.target; },
    textures: () => [...textures.values()].flat(),
    /** Keeps the pictures of these surface sets ('paint', 'floor', ...) and frees the others. */
    keep(sets) {
      for (const [name, list] of textures) {
        if (sets.includes(name.split('_')[0])) continue;
        for (const t of list) t.dispose();
        textures.delete(name);
        pictures.delete(name);
      }
    },
  };
}

/** Soft two-colour surroundings for reflections until (or instead of) the sky picture. */
export function plainEnvironment(pmrem) {
  const s = new THREE.Scene();
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec3 d; void main() { float h = normalize(d).y; vec3 sky = mix(vec3(0.75, 0.82, 0.9), vec3(0.32, 0.5, 0.78), clamp(h, 0.0, 1.0)); gl_FragColor = vec4(mix(vec3(0.36, 0.29, 0.21), sky, smoothstep(-0.05, 0.08, h)), 1.0); }',
  });
  const g = new THREE.SphereGeometry(10, 16, 12);
  s.add(new THREE.Mesh(g, m));
  const t = pmrem.fromScene(s, 0.02);
  g.dispose();
  m.dispose();
  return t;
}
