// The opt-in realism edition (dlc/outbreak/realism): its additions fit the shaders, and the normal
// and the OUTBREAK edition leave it out.
import { existsSync, readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { patchRoom } from '../place/shader.js';
import { patchInside, patchOutside } from '../realism/surface.js';

const standard = () => ({ vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader, uniforms: {} });
const read = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

describe('realism edition', () => {
  it('adds the surfaces of the platform to the standard material', () => {
    const shader = standard();
    patchOutside(shader);
    expect(shader.fragmentShader).toContain('uniform sampler2D uDetail');
    expect(shader.fragmentShader).toContain('diffuseColor.rgb');
  });
  it('adds corners and trim to the rooms, after their own surfaces and before roughness is taken', () => {
    const shader = standard();
    patchRoom(shader, { rooms: 3, fine: true, trails: 1, lights: THREE.ShaderChunk.lights_fragment_begin });
    patchInside(shader);
    const f = shader.fragmentShader;
    expect(f.indexOf('float shade')).toBeGreaterThan(f.indexOf('sRough = sKind.a'));
    expect(f.indexOf('float shade')).toBeLessThan(f.indexOf('roughnessFactor = sRough'));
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
