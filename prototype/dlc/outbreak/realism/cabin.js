// Cabin 03 as Blender has built it again (blender/cabin.py): its own shapes and surfaces, and the light of its
// lamps worked out by Cycles, once with power and once without. It stands in the place of the room the game
// builds from parts; walking, doors and what can be searched stay the game's. ILLUSTRATIVE (Class C).
import * as THREE from 'three';
import { RANGE } from './baked.js';

export const ROOM = 'room_cabin3';
/** How bright the stored light is drawn. */
export const CABIN_GAIN = 1.3;

/** Turns a material of the model into one that takes the light of the cabin from the two pictures. */
export function patchCabin(shader, lights = THREE.ShaderChunk.lights_fragment_begin) {
  const moon = 'getDirectionalLightInfo( directionalLight, directLight );';
  if (!lights.includes(moon)) throw new Error('cabin: the light loop has changed');
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\n#ifndef USE_UV1\nattribute vec2 uv1;\n#endif\nvarying vec2 vCabinUv;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vCabinUv = uv1;');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform sampler2D uLit; uniform sampler2D uDark; uniform float uLamp; uniform float uCabinGain; varying vec2 vCabinUv;')
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance *= max(uLamp, 0.02);')
    // the moon does not reach in here: the window has its own light in the pictures
    .replace('#include <lights_fragment_begin>', lights.replace(moon, moon + '\n directLight.color *= 0.0;'))
    .replace('#include <aomap_fragment>', `#include <aomap_fragment>
  {
    vec3 a = texture2D(uLit, vCabinUv).rgb, b = texture2D(uDark, vCabinUv).rgb;
    vec3 light = mix(b * b, a * a, uLamp) * (${RANGE.toFixed(2)} * uCabinGain);
    reflectedLight.indirectDiffuse = light * material.diffuseColor;
    reflectedLight.indirectSpecular = light * material.specularColor * (1.0 - 0.7 * material.roughness);
  }`);
}

/** Reads the files; null if this build has none. */
export async function loadCabin(made, tierName, bytes) {
  const small = tierName === 'low' ? '_mobile' : '';
  const names = ['./out/cabin.glb', `./out/cabin_lit${small}.webp`, `./out/cabin_dark${small}.webp`];
  if (!names.every((n) => made[n])) return null;
  const [model, ...pictures] = await Promise.all(names.map((n) => bytes(made[n])));
  const textures = [];
  for (const data of pictures) {
    const t = new THREE.Texture(await createImageBitmap(new Blob([data], { type: 'image/webp' }), { colorSpaceConversion: 'none' }));
    Object.assign(t, { minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, flipY: false, generateMipmaps: true, needsUpdate: true });
    textures.push(t);
  }
  const uniforms = { uLit: { value: textures[0] }, uDark: { value: textures[1] }, uLamp: { value: 1 }, uCabinGain: { value: CABIN_GAIN } };
  const own = [...textures];
  let root = null;
  return {
    uniforms,
    /** rooms: the group of the game's rooms; read: the model reader of the simulator. False if the room is not of this place. */
    async mount(rooms, read, anisotropy = 4) {
      const room = rooms.getObjectByName(ROOM);
      if (!room) return false;
      const scene = (await read('realism/cabin.glb', model)).scene;
      scene.name = 'realism_cabin';
      scene.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = o.receiveShadow = false;
        const m = o.material;
        m.side = THREE.DoubleSide;
        for (const t of [m.map, m.normalMap]) if (t) { t.anisotropy = anisotropy; own.push(t); }
        m.onBeforeCompile = (shader) => { Object.assign(shader.uniforms, uniforms); patchCabin(shader); };
        m.customProgramCacheKey = () => 'cabin';
        own.push(o.geometry, m);
      });
      room.geometry.setDrawRange(0, 0); // the game's own build of the room is not drawn; what hangs on it is
      room.add(scene);
      root = scene;
      return true;
    },
    get mounted() { return Boolean(root); },
    dispose() { if (root) root.removeFromParent(); for (const x of own) x.dispose(); },
  };
}
