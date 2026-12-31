// The light of the platform at night as Blender (Cycles) has worked it out (blender/bake.py): every lamp of the
// platform with its shadows, and the light that steel, decks and rooms throw back. It takes the place of the
// estimate that the simulator draws on the surfaces of the platform model (one top-down map of the lamps, no
// shadows). What moves (people, the copies of small parts, the machines in detail) keeps the simulator's light.
// The moon, the torch and the lamps of ./lighting.js stay real lights with their own shadows on top.
// ILLUSTRATIVE (Class C): a picture of light, not a lighting calculation.
import * as THREE from 'three';

/** sqrt(light / RANGE) is stored; RANGE as in blender/bake.py. */
export const RANGE = 4.0;
/** How bright the stored light is drawn: the camera of the game against the picture that Cycles makes. */
export const GAIN = 1.3;

const VERT = `
#ifndef USE_UV1
attribute vec2 uv1;
#endif
varying vec2 vBakeUv;
`;
const FRAG = `
uniform sampler2D uBake;
uniform float uBakeGain;
varying vec2 vBakeUv;
`;

/** Turns the shader of one material of the platform so that it takes its light from the picture. */
export function patchBaked(shader) {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\n' + VERT)
    .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vBakeUv = uv1;');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\n' + FRAG)
    // what the lights of three.js have given (moon, torch, the lamps with shadows), before the estimate is added
    .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n  vec3 rlDirect = reflectedLight.directDiffuse;')
    .replace('#include <aomap_fragment>', `#include <aomap_fragment>
  {
    vec3 bk = texture2D(uBake, vBakeUv).rgb;
    reflectedLight.indirectDiffuse = bk * bk * (${RANGE.toFixed(2)} * uBakeGain) * material.diffuseColor;
    reflectedLight.directDiffuse = rlDirect;
  }`);
}

/** Reads the pictures; returns null if this build has none. made: the files of ./out, as in index.js. */
export async function loadBaked(made, tierName, bytes) {
  const names = [0, 1].map((k) => `./out/bake_${k}${tierName === 'low' ? '_mobile' : ''}.webp`);
  if (!names.every((n) => made[n]) || !made['./out/platform_main.glb']) return null;
  const textures = [];
  for (const n of names) {
    const t = new THREE.Texture(await createImageBitmap(new Blob([await bytes(made[n])], { type: 'image/webp' }), { colorSpaceConversion: 'none' }));
    Object.assign(t, { minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, flipY: false, generateMipmaps: true, needsUpdate: true });
    textures.push(t);
  }
  const gain = [{ value: GAIN }, { value: GAIN * 1.5 }]; // the jacket gets only the sky and some spill: drawn a little lighter
  return {
    textures,
    gain,
    /** The uniforms of one picture. */
    uniforms: (k) => ({ uBake: { value: textures[k] }, uBakeGain: gain[k] }),
    /** Which picture a mesh of the platform model has its light in, or -1. */
    atlas(o) {
      if (!o.isMesh || o.isInstancedMesh || !o.geometry.getAttribute('uv1')) return -1;
      const k = o.userData.bake;
      return k === 0 || k === 1 ? k : 0; // meshes joined by the simulator (the far parts) lie in the first one
    },
    dispose() { for (const t of textures) t.dispose(); },
  };
}
