// The opt-in realism edition (npm run build:outbreak-realism). Only the look changes: detail on the surfaces of the
// platform and the rooms, parts of machines that Blender has rounded, and pipework and fittings it has added. Nothing of the rules, the walking grid,
// the places of things or the people is touched, and if anything here fails the game looks as it always does.
import * as THREE from 'three';
import { createClouds } from './sky.js';
import { patchInside, patchOutside } from './surface.js';

// made by blender/build.py, never committed
const made = import.meta.glob('./out/*.{glb,webp}', { query: '?url', import: 'default', eager: true });
/** File of the simulator -> the file that stands in for it. */
export const SWAP = { 'offshore/platform_kit.glb': './out/platform_kit.glb', 'models/detail_kit.glb': './out/detail_kit.glb' };
/** Materials that stay as they are: light, glass, marks. */
const PLAIN = /^(Lamp|Glass|Line_|Flame|Site_Window|Outbreak_Spot)/;
/** How much rust and standing water a material of the platform takes. */
const amount = (name) => (/Chrome|Stainless|Steel_Bare/.test(name) ? [0.3, 0.5] : /Rubber|Wood|Room_/.test(name) ? [0, /Room_/.test(name) ? 0 : 0.6] : /Grating|Floor|Concrete/.test(name) ? [0.7, 1] : [1, 0.85]);

async function bytes(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(url + ': ' + r.status);
  return r.arrayBuffer();
}

export function createRealism({ tierName }) {
  const uniforms = { uDetail: { value: null } }, models = new Map(), done = new WeakSet(), copies = new Map();
  const info = { swapped: [], structure: 0, outside: 0, inside: 0, errors: [] };
  const fail = (e) => { info.errors.push(String((e && e.message) || e)); };
  const fine = tierName !== 'minimal';
  let steel = null, read = null; // the pipework and fittings that Blender has put on the platform

  function patch(material, code, extra) {
    if (done.has(material)) return false;
    done.add(material);
    const before = material.onBeforeCompile, key = material.customProgramCacheKey, own = Object.prototype.hasOwnProperty.call(material, 'customProgramCacheKey') ? key.bind(material) : () => '';
    material.onBeforeCompile = (shader, renderer) => {
      before.call(material, shader, renderer);
      Object.assign(shader.uniforms, uniforms, extra);
      code(shader);
    };
    material.customProgramCacheKey = () => 'rl|' + code.name + '|' + own();
    material.needsUpdate = true;
    return true;
  }
  const meshes = (root, take) => root.traverse((o) => { if (o.isMesh && o.material.isMeshStandardMaterial && !PLAIN.test(o.material.name)) take(o); });
  const outside = (material) => {
    if (!material.userData.fx) return; // without the additions of the simulator there is no place in the world to go by
    const [rust, wet] = amount(material.name);
    if (patch(material, patchOutside, { uRust: { value: rust }, uWet: { value: wet } })) info.outside += 1;
  };

  /** The new parts wear the materials of the platform: the same lamps, night and marks fall on them. */
  async function addSteel(platform) {
    const own = new Map();
    platform.traverse((o) => { if (o.isMesh && !own.has(o.material.name)) own.set(o.material.name, o.material); });
    if (!own.has('Site_VC')) throw new Error('the platform has no painted steel');
    const parts = (await read('realism/structure.glb', steel)).scene;
    parts.name = 'realism_structure';
    parts.traverse((o) => {
      if (!o.isMesh) return;
      o.material = own.get(o.material.name) || own.get('Site_VC');
      o.castShadow = false;
      o.receiveShadow = true;
      info.structure += 1;
    });
    platform.add(parts);
  }

  return {
    info,
    /** Before the models are read. */
    async load() {
      if (!fine) return; // the weakest tier keeps the plain picture
      try {
        const map = made['./out/detail.webp'];
        if (!map) throw new Error('no detail picture in this build');
        const texture = new THREE.Texture(await createImageBitmap(new Blob([await bytes(map)], { type: 'image/webp' }), { colorSpaceConversion: 'none' }));
        Object.assign(texture, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: tierName === 'high' ? 8 : 4, flipY: false, needsUpdate: true });
        uniforms.uDetail.value = texture;
      } catch (e) { fail(e); }
      if (tierName === 'low') return; // the far view of this tier has no triangles to spare: surfaces only
      for (const [name, file] of Object.entries(SWAP)) if (made[file]) await bytes(made[file]).then((b) => models.set(name, b), fail);
      const file = made[tierName === 'high' ? './out/structure.glb' : './out/structure_mobile.glb'];
      if (file) await bytes(file).then((b) => { steel = b; }, fail);
    },
    /** The loader of the simulator, with the rounded parts in place of its own. */
    files(files) {
      read = files.model;
      return { ...files, model: (name, buf = null) => { if (!models.has(name)) return files.model(name, buf); info.swapped.push(name); return files.model(name, models.get(name)); } };
    },
    /** The stage of the simulator: detailed machines that come later get the same surfaces, on copies of their materials. */
    shell: (shell) => ({
      ...shell,
      prepareEquipment(root) {
        shell.prepareEquipment(root);
        if (!uniforms.uDetail.value) return;
        meshes(root, (o) => {
          const m = o.material;
          if (!m.userData.fx) return;
          if (!copies.has(m)) { // the originals are shared with the training scenes
            const c = m.clone();
            Object.assign(c, { onBeforeCompile: m.onBeforeCompile, customProgramCacheKey: m.customProgramCacheKey, userData: m.userData });
            copies.set(m, c);
            outside(c);
          }
          o.material = copies.get(m);
        });
      },
    }),
    /** After everything stands and before it is compiled. */
    async dress({ platform, rooms, sky = null }) {
      if (!uniforms.uDetail.value) return;
      try {
        if (sky && tierName !== 'low') platform.add(createClouds(uniforms.uDetail, sky));
        if (steel && read) await addSteel(platform).catch(fail);
        meshes(platform, (o) => outside(o.material));
        meshes(rooms, (o) => { if (o.geometry.getAttribute('aInfo') && o.material.userData.fx !== undefined && /^(room|later)_/.test(o.name) && patch(o.material, patchInside, {})) info.inside += 1; });
      } catch (e) { fail(e); }
    },
  };
}
