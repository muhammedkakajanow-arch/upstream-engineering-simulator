// Textures, sky and model files of the scene (ROADMAP 1e.1). Every material gets its texture slots
// at once, filled with a one-pixel stand-in of a neutral colour; the picture is put into the same
// texture when it arrives. So shader programs are compiled once and the rig is visible without
// waiting for pictures, and a picture that never arrives leaves a plain painted surface.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { fetchAsset, limiter } from '../core/fetchAsset.js';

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

export function createAssets({ renderer, tracker, anisotropy = 1, textureScale = 1 }) {
  const gltf = new GLTFLoader();
  const textures = new Map(); // name -> [THREE.Texture, ...] (one per repeat)

  const lane = limiter(4);
  const bytes = (file) => lane(() => tracker.run(file, (onBytes, onRetry) => fetchAsset(assetUrl(file), { onBytes, onRetry })));
  const parse = (file, buf) => gltf.parseAsync(buf, assetUrl(file).replace(/[^/]*$/, ''));

  /** Texture `name` (for example 'paint_diff'); usable at once. */
  function tex(name, srgb, repeat = 1) {
    const list = textures.get(name) || [];
    const known = list.find((t) => t.repeat.x === repeat);
    if (known) return known;
    const [set, kind] = name.split('_');
    const color = kind === 'nor' ? STAND_IN.nor : kind === 'arm' ? STAND_IN.arm[set] || STAND_IN.arm.default : STAND_IN.diff[set] || '#999999';
    const t = new THREE.Texture(list.length ? list[0].image : pixel(color));
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat, repeat);
    t.anisotropy = anisotropy;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    textures.set(name, [...list, t]);
    return t;
  }

  /** Fetches and decodes one picture (off the main thread) and puts it into its textures. */
  async function picture(name) {
    const buf = await bytes('textures/' + name + '.jpg');
    const opts = { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' };
    // the surface pictures are 1024 px wide; weaker devices decode them smaller (a quarter of the memory)
    if (textureScale < 1) Object.assign(opts, { resizeWidth: Math.round(1024 * textureScale), resizeHeight: Math.round(1024 * textureScale), resizeQuality: 'medium' });
    const img = await createImageBitmap(new Blob([buf], { type: 'image/jpeg' }), opts);
    for (const t of textures.get(name) || []) {
      t.dispose(); // the size changes; WebGL texture storage is fixed
      t.image = img;
      t.flipY = false; // already turned while decoding
      t.needsUpdate = true;
      await yieldNow();
      renderer.initTexture(t);
    }
  }

  return {
    tex,
    parts: () => [...textures.keys()],
    picture,
    json: async (file) => JSON.parse(new TextDecoder().decode(await bytes(file))),
    bytes,
    model: async (file, buf = null) => parse(file, buf || await bytes(file)),
    async sky(file) {
      const d = new RGBELoader().parse(await bytes(file));
      const t = new THREE.DataTexture(d.data, d.width, d.height, THREE.RGBAFormat, d.type);
      t.colorSpace = THREE.LinearSRGBColorSpace;
      t.minFilter = t.magFilter = THREE.LinearFilter;
      t.generateMipmaps = false;
      t.flipY = true;
      t.mapping = THREE.EquirectangularReflectionMapping;
      t.needsUpdate = true;
      return t;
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
  const t = pmrem.fromScene(s, 0.02).texture;
  g.dispose();
  m.dispose();
  return t;
}
