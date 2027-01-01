// The opt-in realism edition (npm run build:outbreak-realism). Only the look changes: detail on the surfaces of the
// platform and the rooms, machines that Blender has built again in detail, and pipework and fittings it has added. Nothing of the rules, the walking grid,
// the places of things or the people is touched, and if anything here fails the game looks as it always does.
import * as THREE from 'three';
import { loadBaked, patchBaked } from './baked.js';
import { loadCabin } from './cabin.js';
import { createCinema } from './cinema.js';
import { createAir } from './air.js';
import { createLighting } from './lighting.js';
import { loadRooms, patchRooms } from './rooms.js';
import { createClouds } from './sky.js';
import { equip, FABRIC, REACH } from './people.js';
import { patchInside, patchOutside, patchPerson } from './surface.js';

// made by the scripts in blender/, never committed
const made = import.meta.glob(['./out/*.{glb,webp}', './out/rooms_*.bin'], { query: '?url', import: 'default', eager: true });
/** File of the simulator -> the files that stand in for it: the machines in detail, and lighter ones for the weakest tier that shows them. */
export const SWAP = {
  'offshore/platform_kit.glb': { full: './out/platform_kit.glb', light: './out/platform_kit_mobile.glb' },
  'models/detail_kit.glb': { full: './out/detail_kit.glb', light: './out/detail_kit_mobile.glb' },
};
/** Rooms and doors of the platform model: the game has its own, and hides these in its own way. */
const HIDDEN = /^(rooms|leaf)__/;
/** Materials that stay as they are: light, glass, marks. */
const PLAIN = /^(Lamp|Glass|Line_|Flame|Site_Window|Outbreak_Spot)/;
/** How much rust and standing water a material of the platform takes. */
const amount = (name) => (/Chrome|Stainless|Steel_Bare/.test(name) ? [0.15, 0.5] : /Rubber|Wood|Room_/.test(name) ? [0, /Room_/.test(name) ? 0 : 0.6] : /Grating|Floor|Concrete/.test(name) ? [0.18, 0.9] : [0.55, 0.7]);
/** What a material is, for the shader: 0 painted steel, 1 bare or plated metal, 2 rubber and the like, 3 it has pictures of its own. */
const kind = (name) => (/Chrome|Stainless|Steel_Bare/.test(name) ? 1 : /Rubber|Wood|Room_/.test(name) ? 2 : /Grating|Floor|Concrete/.test(name) ? 3 : 0);
/** A clear night with a moon: there is a horizon, and the sea can be told from the sky. */
/** The room material with the surfaces of the realism edition and the light from Blender. */
function litRooms(shader) { patchRooms(shader); patchInside(shader); }
const NIGHT = { zenith: [0.0026, 0.0042, 0.0082], haze: [0.013, 0.018, 0.026] };

async function bytes(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(url + ': ' + r.status);
  return r.arrayBuffer();
}

export function createRealism({ tierName }) {
  const uniforms = { uDetail: { value: null }, uSteelN: { value: null }, uSteelA: { value: null } }, models = new Map(), done = new WeakSet(), copies = new Map();
  const info = { swapped: [], structure: 0, outside: 0, inside: 0, people: 0, baked: 0, cabin: false, rooms: 0, errors: [] };
  const figure = patchPerson(FABRIC);
  const fail = (e) => { info.errors.push(String((e && e.message) || e)); };
  const fine = tierName !== 'minimal';
  let far = null; // machines of the platform model that Blender has built again, standing where the old ones stood
  let steel = null, read = null; // the pipework and fittings that Blender has put on the platform
  const lighting = createLighting(); // the lamps of the pump bay, and what metal mirrors
  let stage = null, baked = null; // the light that Blender has worked out for the platform model
  let cabin = null, lampPower = () => 1; // cabin 03, built again in full detail
  let lights = null, roomPower = () => 1; // the light of the other rooms
  let cinema = null; // the picture as a film camera takes it
  let raw = null; // the files of the simulator as they are
  let air = null, dark = { night: 0, lamps: 1 }; // the lit mist round the lamps, and how dark it is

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
    if (patch(material, patchOutside, { uRust: { value: rust }, uWet: { value: wet }, uKind: { value: kind(material.name) } })) info.outside += 1;
  };

  /** A mesh of the platform model takes its light from picture k: on its own copy of the material, after the surfaces. */
  const lit = new Map();
  function bake(o, k) {
    const m = o.material, key = m.uuid + k;
    if (!lit.has(key)) {
      const c = m.clone();
      Object.assign(c, { onBeforeCompile: m.onBeforeCompile, customProgramCacheKey: m.customProgramCacheKey, userData: m.userData });
      outside(c);
      const before = c.onBeforeCompile, own = c.customProgramCacheKey.bind(c), extra = baked.uniforms(k);
      c.onBeforeCompile = (shader, renderer) => { before.call(c, shader, renderer); Object.assign(shader.uniforms, extra); patchBaked(shader); };
      c.customProgramCacheKey = () => 'bk|' + own();
      lit.set(key, c);
    }
    o.material = lit.get(key);
    info.baked += 1;
  }

  /** The new parts wear the materials of the platform: the same lamps, night and marks fall on them. */
  /** Parts of the platform model built again: the old ones are taken out of the model as it is read (before the game joins its far parts). */
  const OLD_FAR = /^far_fire_pump__/;
  async function addFar(platform) {
    const own = new Map();
    platform.traverse((o) => { if (o.isMesh && !own.has(o.material.name)) own.set(o.material.name, o.material); });
    if (!own.has('Site_VC')) throw new Error('the platform has no painted steel');
    const parts = (await read('realism/far_kit.glb', far)).scene;
    parts.name = 'realism_far';
    let count = 0;
    parts.traverse((o) => {
      if (!o.isMesh) return;
      o.material = own.get(o.material.name) || own.get('Site_VC');
      o.castShadow = o.receiveShadow = true;
      count += 1;
    });
    platform.add(parts);
    info.far = count;
  }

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
        for (const [u, name] of [['uSteelN', './out/steel_n.webp'], ['uSteelA', './out/steel_a.webp']]) {
          if (!made[name]) throw new Error('no ' + name + ' in this build');
          const t = new THREE.Texture(await createImageBitmap(new Blob([await bytes(made[name])], { type: 'image/webp' }), { colorSpaceConversion: 'none' }));
          Object.assign(t, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: tierName === 'high' ? 8 : 4, flipY: false, needsUpdate: true });
          uniforms[u].value = t;
        }
        baked = await loadBaked(made, tierName, bytes);
        if (baked) models.set('offshore/platform_main.glb', await bytes(made['./out/platform_main.glb']));
      } catch (e) { fail(e); baked = null; }
      lights = await loadRooms(made, tierName, bytes).catch((e) => { fail(e); return null; });
      cabin = await loadCabin(made, tierName, bytes).catch((e) => { fail(e); return null; });
      for (const [name, { full, light }] of Object.entries(SWAP)) {
        const file = made[tierName === 'low' ? light : full];
        if (file) await bytes(file).then((b) => models.set(name, b), fail);
      }
      if (tierName === 'low') return; // the far view of this tier has no triangles to spare for more
      const file = made[tierName === 'high' ? './out/structure.glb' : './out/structure_mobile.glb'];
      if (file) await bytes(file).then((b) => { steel = b; }, fail);
      const farFile = made[tierName === 'high' ? './out/far_kit.glb' : './out/far_kit_mobile.glb'];
      if (farFile && !/[?&]far=0\b/.test(globalThis.location ? location.search : '')) await bytes(farFile).then((b) => { far = b; }, fail);
    },
    /**
     * The stage of the simulator has set its sky; at night it is made lighter here. sky: uniforms of the dome,
     * fog: of the scene. Returns the state of the time that the sea goes by.
     */
    moonlight(state, sky, fog) {
      dark = { night: THREE.MathUtils.clamp(state.stars || 0, 0, 1), lamps: state.lamps === undefined ? 1 : state.lamps };
      if (!fine || !(state.stars > 0.5)) return state;
      const night = { ...state, ...NIGHT };
      sky.zenith.value.setRGB(...night.zenith);
      sky.haze.value.setRGB(...night.haze);
      sky.sunColor.value.setRGB(...state.sun).multiplyScalar(0.42); // the moon and its way across the water
      fog.color.setRGB(...night.haze);
      if (air) Object.assign(fog, { near: Math.min(fog.near, 18), far: Math.min(fog.far, 520) }); // damp air: the far lamps and the horizon sink into it
      return night;
    },
    /** For world/people.js: how far the finer meshes reach, what everybody carries, and the cloth. */
    people: fine ? {
      reach: REACH[tierName],
      equip(a, file, hang, material) {
        try {
          if (tierName !== 'low') equip(a, file, hang, material);
          if (uniforms.uDetail.value && patch(a.body.mesh.material, figure, { uGloves: { value: a.wears.includes('helmet') ? 1 : 0 } })) info.people += 1;
        } catch (e) { fail(e); }
      },
    } : null,
    /** The loader of the simulator, with the rebuilt machines in place of its own. */
    files(files) {
      read = files.model;
      raw = files.bytes;
      const model = async (name, buf = null) => {
        if (models.has(name)) { info.swapped.push(name); buf = models.get(name); }
        const loaded = await files.model(name, buf);
        if (far && name === 'offshore/platform_main.glb') {
          const gone = [];
          loaded.scene.traverse((o) => { if (OLD_FAR.test(o.name)) gone.push(o); });
          for (const o of gone) o.removeFromParent();
          info.replaced = gone.length;
        }
        return loaded;
      };
      return { ...files, model };
    },
    /** The stage of the simulator: detailed machines that come later get the same surfaces, on copies of their materials. */
    shell: (shell) => (stage = shell) && ({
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
    /** Every picture: the lamps follow the player, and once outside the surroundings are taken for the metal to mirror. */
    frame(where) { if (cabin) cabin.uniforms.uLamp.value = lampPower(); if (lights) lights.uniforms.uRoomsPower.value.set(roomPower(0), roomPower(1)); if (air) air.set({ ...dark, inside: where.inside }); if (cinema && cinema.tooSlow && !/[?&]cinema=1\b/.test(location.search)) { stage.setPost(null); cinema.dispose(); cinema = null; info.cinema = 'too slow'; } try { lighting.frame(where); } catch (e) { fail(e); lighting.dispose(); } info.lamps = lighting.info; },
    dispose() { if (air) { air.dispose(); air = null; } if (cinema) { if (stage.setPost) stage.setPost(null); cinema.dispose(); cinema = null; } lighting.dispose(); if (baked) baked.dispose(); if (cabin) cabin.dispose(); if (lights) lights.dispose(); },
    /** After everything stands and before it is compiled. */
    async dress({ platform, rooms, sky = null, power = null }) {
      if (power) { lampPower = () => power(1); roomPower = power; }
      if (lights) await lights.mount(rooms).then((n) => { info.rooms = n; }, fail);
      if (cabin && read) await cabin.mount(rooms, read, tierName === 'high' ? 8 : 4).then((ok) => { info.cabin = ok; }, fail);
      if (!uniforms.uDetail.value || !uniforms.uSteelA.value) return;
      try {
        if (stage && tierName !== 'low') {
          stage.setPicture({ pixelRatio: 2 });
          lighting.mount(stage, platform);
          if (stage.setPost && !/[?&]cinema=0\b/.test(globalThis.location ? location.search : '')) {
            cinema = await createCinema({ renderer: stage.renderer, scene: stage.scene, camera: stage.camera, tierName, ao: stage.diag.ao === 'on' }).catch((e) => { fail(e); return null; });
            if (cinema) { stage.setPost(cinema); info.cinema = cinema.passes; }
          }
        }
        if (sky && tierName !== 'low') platform.add(createClouds(uniforms.uDetail, sky));
        if (tierName !== 'low' && !/[?&]air=0\b/.test(globalThis.location ? location.search : '')) { air = raw ? createAir(JSON.parse(new TextDecoder().decode(await raw('offshore/platform_layout.json')))) : null; if (air) { platform.add(air.mesh); info.air = air.count; } }
        if (steel && read) await addSteel(platform).catch(fail);
        if (far && read) await addFar(platform).catch(fail);
        if (baked) meshes(platform, (o) => { const k = baked.atlas(o); if (k >= 0 && o.material.userData.fx && !HIDDEN.test(o.name)) bake(o, k); });
        meshes(platform, (o) => outside(o.material));
        meshes(rooms, (o) => { if (o.geometry.getAttribute('aInfo') && o.material.userData.fx !== undefined && /^(room|later)_/.test(o.name) && patch(o.material, info.rooms ? litRooms : patchInside, info.rooms ? lights.uniforms : {})) info.inside += 1; });
      } catch (e) { fail(e); }
    },
  };
}
