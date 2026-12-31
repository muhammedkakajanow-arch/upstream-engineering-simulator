// The opt-in realism edition (dlc/outbreak/realism): its additions fit the shaders, and the normal
// and the OUTBREAK edition leave it out.
import { existsSync, readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { inflateSync } from 'node:zlib';
import { patchRoom } from '../place/shader.js';
import { createBody, createDresser, readPeople } from '../people/model.js';
import { createMotion, createRig } from '../people/motion.js';
import { equip, FABRIC } from '../realism/people.js';
import { patchInside, patchOutside, patchPerson } from '../realism/surface.js';
import { patchBaked } from '../realism/baked.js';
import { patchCabin } from '../realism/cabin.js';
import { cabinSpec } from '../realism/tools/cabin_spec.mjs';

const standard = () => ({ vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader, uniforms: {} });
const read = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

describe('realism edition', () => {
  it('adds the surfaces of the platform to the standard material', () => {
    const shader = standard();
    patchOutside(shader);
    expect(shader.fragmentShader).toContain('uniform sampler2D uDetail');
    expect(shader.fragmentShader).toContain('diffuseColor.rgb');
  });
  it('takes the light of the platform from the baked picture, after the surfaces and the lights of three.js', () => {
    const shader = standard();
    patchOutside(shader);
    patchBaked(shader);
    const f = shader.fragmentShader;
    expect(shader.vertexShader).toContain('vBakeUv = uv1;');
    expect(f).toContain('uniform sampler2D uBake');
    expect(f.indexOf('vec3 rlDirect')).toBeGreaterThan(f.indexOf('#include <lights_fragment_end>'));
    expect(f.indexOf('reflectedLight.indirectDiffuse = bk')).toBeGreaterThan(f.indexOf('vec3 rlDirect'));
  });
  it('lights the rebuilt cabin from its two pictures, keeps the moon out and follows the power', () => {
    const shader = standard();
    patchCabin(shader);
    expect(shader.vertexShader).toContain('vCabinUv = uv1;');
    expect(shader.fragmentShader).toContain('directLight.color *= 0.0;');
    expect(shader.fragmentShader).toContain('mix(b * b, a * a, uLamp)');
  });
  it('takes the measures of cabin 03 from the game: its two doors and its floor', () => {
    const spec = cabinSpec();
    expect(spec.openings.map((o) => o.side).sort()).toEqual(['x-', 'z-']);
    expect([spec.y, spec.height]).toEqual([7, 2.5]);
  });
  it('adds corners and trim to the rooms, after their own surfaces and before roughness is taken', () => {
    const shader = standard();
    patchRoom(shader, { rooms: 3, fine: true, trails: 1, lights: THREE.ShaderChunk.lights_fragment_begin });
    patchInside(shader);
    const f = shader.fragmentShader;
    expect(f.indexOf('float shade')).toBeGreaterThan(f.indexOf('sRough = sKind.a'));
    expect(f.indexOf('float shade')).toBeLessThan(f.indexOf('roughnessFactor = sRough'));
  });
  it('gives the figures their cloth and what they carry', () => {
    const packed = inflateSync(readFileSync(new URL('../assets/people.bin', import.meta.url)));
    const file = readPeople(packed.buffer.slice(packed.byteOffset, packed.byteOffset + packed.length));
    const looks = JSON.parse(read('content/incident/looks.json')), dresser = createDresser(file, { colour: null, relief: null, masks: null });
    const look = looks.find((l) => (l.gear || []).includes('helmet')), m = createMotion(createRig(file.jointsOf(look.id)), {}), body = createBody(dresser, look.id, look, m);
    const shader = standard();
    body.mesh.material.onBeforeCompile(shader);
    patchPerson(FABRIC)(shader);
    expect(shader.fragmentShader.indexOf('rlHeight = d.r')).toBeGreaterThan(shader.fragmentShader.indexOf('roughnessFactor = pRough;'));
    const carried = [];
    equip({ body, m, wears: look.gear }, file, (a, bone, geometry) => carried.push({ bone, geometry }), null);
    expect(carried.map((c) => c.bone)).toEqual(['hips', 'chest', 'head']);
    for (const { bone, geometry } of carried) {
      geometry.computeBoundingBox();
      const { min, max } = geometry.boundingBox;
      expect([min.x, max.x, min.y, max.y, min.z, max.z].every(Number.isFinite), bone).toBe(true);
      expect(max.x - min.x, bone).toBeLessThan(0.6); // on the body, not somewhere else
      expect(min.y, bone).toBeGreaterThan(0.6);
      expect(max.y, bone).toBeLessThan(2.1);
    }
  });
  it('stands in only for files that the simulator has', () => {
    for (const [, name] of read('realism/index.js').matchAll(/'((?:offshore|models)\/[a-z_]+\.glb)'/g)) expect(existsSync(new URL('../../../public/assets3d/' + name, import.meta.url)), name).toBe(true);
  });
  it('leaves the ladders, doors and spots of every chapter clear', () => {
    const tool = read('realism/tools/keep_clear.mjs'), structure = read('realism/blender/structure.py');
    for (const kind of ['ladder', 'spot', 'door']) expect(tool).toContain(`kind: '${kind}'`);
    for (const chapter of ['incident', 'below', 'signal']) expect(tool).toContain(`content/${chapter}/`);
    expect(structure).toContain('forbidden(');
    expect(tool).toContain("kind: 'room'");
  });
  it('is switched on by its own build only', () => {
    expect(readFileSync(new URL('../../../.env.outbreak', import.meta.url), 'utf8')).toContain('VITE_OUTBREAK_REALISM=0');
    expect(readFileSync(new URL('../../../.env.outbreak-realism', import.meta.url), 'utf8')).toContain('VITE_OUTBREAK_REALISM=1');
    expect(read('index.js')).toContain("import.meta.env.VITE_OUTBREAK_REALISM === '1'");
  });
});
