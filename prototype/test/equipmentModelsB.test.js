import { describe, it, expect } from 'vitest';
import { readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Close-up models of tools/blender/build_equipment_b.py (ROADMAP 1e.4): hoisting equipment,
// standpipe manifold, tank fittings, choke manifold. ILLUSTRATIVE (Class C): these tests check the
// file contract and the fit into the site, not engineering.
const ASSETS = fileURLToPath(new URL('../public/assets3d/', import.meta.url));
const READ = { 5120: ['readInt8', 1, 127], 5121: ['readUInt8', 1, 255], 5123: ['readUInt16LE', 2, 65535], 5125: ['readUInt32LE', 4, 1], 5126: ['readFloatLE', 4, 1] };
const WIDTH = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };

function readGlb(file) {
  const buf = readFileSync(ASSETS + file);
  expect(buf.readUInt32LE(0)).toBe(0x46546c67);
  const n = buf.readUInt32LE(12);
  const doc = JSON.parse(buf.subarray(20, 20 + n).toString('utf8'));
  const bin = buf.subarray(28 + n);
  const rows = (i) => {
    const a = doc.accessors[i], v = doc.bufferViews[a.bufferView];
    const [read, size, max] = READ[a.componentType], w = WIDTH[a.type], step = v.byteStride || w * size, at = (v.byteOffset || 0) + (a.byteOffset || 0);
    return Array.from({ length: a.count }, (_, r) => Array.from({ length: w }, (_, c) => bin[read](at + r * step + c * size) / (a.normalized ? max : 1)));
  };
  const nodes = doc.nodes.map((nd) => {
    const prim = doc.meshes[nd.mesh].primitives[0], at = nd.translation || [0, 0, 0];
    return { ...nd, prim, at, id: nd.name.split('__')[0], mat: nd.name.split('__')[1], points: () => rows(prim.attributes.POSITION).map((p) => p.map((c, k) => c + at[k])) };
  });
  return { doc, rows, nodes };
}
const box = (pts) => pts.reduce((b, p) => { p.forEach((v, k) => { b[0][k] = Math.min(b[0][k], v); b[1][k] = Math.max(b[1][k], v); }); return b; }, [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]]);

const rig = readGlb('models/rig_main.glb');
const site = readGlb('models/site_main.glb');
const layout = JSON.parse(readFileSync(ASSETS + 'models/rig_layout.json', 'utf8'));
const farBox = (g, id) => { const b = box(g.nodes.filter((n) => n.id === id).flatMap((n) => n.points())); return [b[0][0], b[1][0], b[0][2], b[1][2]]; };

const AGITATORS = ['agitator1', 'agitator2a', 'agitator2b', 'agitator3a', 'agitator3b'];
const TANK_VALVES = ['tank1_suction', 'tank2_suction', 'tank3_suction', 'equalizer12', 'equalizer23'];
const LEVELS = ['level1', 'level2', 'level3'];
const CHOKE_VALVES = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) => 'valve_' + k);
// areas: [x0, x1, z0, z1] that the model may use up to 2 m above its floor; joins: ends of present lines it must meet
const MODELS = {
  drawworks: { tris: 16000, floor: 7, areas: [[-6.0, -3.4, -2.8, 2.8]], joins: [], moves: ['drum', 'brake'], anchors: ['drum', 'line', 'brake', 'motors', 'gearbox', 'guard'] },
  top_drive: { tris: 22000, joins: [layout.topDrive.hoseEnd], moves: ['quill', 'sheaves', 'links'], anchors: ['block', 'motor', 'gooseneck', 'quill', 'links', 'elevators', 'dolly'] },
  crown_block: { tris: 6000, floor: 46.5, areas: [farBox(rig, 'far_crown')], joins: [], moves: ['sheaves', 'fast_sheave'], anchors: ['sheaves', 'platform'] },
  // the strip along the discharge line where nobody can walk (site_nav.bin)
  standpipe_manifold: { tris: 12000, floor: 7, areas: [[-6.15, -2.75, -4.25, -2.6]], joins: [[-3.1, 7.6, -3.9], [-6.0, 7.6, -3.9]], moves: ['sp_valve_a', 'sp_valve_b', 'sp_bleed', 'needle'], anchors: ['sp_valve_a', 'sp_valve_b', 'sp_bleed', 'needle', 'standpipe'] },
  // the tank row with the suction valves, and the corner of the mixing hopper
  tank_fittings: { tris: 16000, floor: 0, areas: [[-26.1, 8.5, 12.4, 17.2], farBox(rig, 'far_hopper')], joins: [[-17.5, 0.8, 16.6], [-5.75, 0.8, 16.6], [-26.05, 0.75, 13.6]],
    moves: [...AGITATORS, ...TANK_VALVES, ...LEVELS], anchors: [...AGITATORS, ...TANK_VALVES, ...LEVELS, 'hopper', 'mud_gun', 'deck'] },
  // the skid, and the outlet to the flare beside the present separator line
  choke_manifold: { tris: 18000, floor: 0, areas: [farBox(site, 'far_choke'), [13.4, 13.75, 5, 9.65]], joins: [[9.6, 1.17, 4.5], [13.1, 1.17, 6.2], [13.6, 0.44, 9.5]],
    moves: ['choke_hand', ...CHOKE_VALVES, 'needle1', 'needle2'], anchors: ['buffer', 'hand_choke', 'remote_choke', 'valves', 'gauges'] },
};
const RIG_MATERIALS = [...readFileSync(fileURLToPath(new URL('../tools/blender/build_rig.py', import.meta.url)), 'utf8').matchAll(/^ {4}'([A-Z]\w+)': \(0x/gm)].map((m) => m[1]);

describe.each(Object.entries(MODELS))('close-up model %s', (name, want) => {
  const g = readGlb(`equipment/${name}.glb`);
  const info = JSON.parse(readFileSync(ASSETS + `equipment/${name}.json`, 'utf8'));
  const machine = g.nodes.filter((n) => n.name !== 'static__Wire'); // the fast line runs up to the crown
  const pts = machine.flatMap((n) => n.points());
  const all = box(pts);

  it('stays inside its budget and uses the materials of the rig', () => {
    const tris = g.nodes.reduce((s, n) => s + g.doc.accessors[n.prim.indices].count / 3, 0);
    expect(tris).toBeLessThanOrEqual(want.tris);
    expect(tris).toBeGreaterThan(want.tris * 0.5);
    expect(g.doc.materials.length).toBeLessThanOrEqual(8);
    for (const m of g.doc.materials) expect(RIG_MATERIALS).toContain(m.name);
    expect(g.doc.images).toBeUndefined();
    expect(statSync(ASSETS + `equipment/${name}.glb`).size).toBeLessThan(0.9e6);
  });
  it('names its nodes as the description says', () => {
    expect(info).toMatchObject({ schema: 'use.equipment/1', class: 'C (illustrative)', file: name + '.glb', units: 'm' });
    expect([info.model, info.note, info.reeving && info.reeving.about].join(' ')).not.toMatch(/\d/); // no claimed sizes
    for (const n of g.nodes) {
      expect(n.name).toMatch(/^(static|move_[a-z][a-z0-9_]*?)__[A-Z][A-Za-z_]+$/);
      expect(n.mat).toBe(g.doc.materials[n.prim.material].name);
      expect([n.rotation, n.scale, n.matrix, n.children]).toEqual([undefined, undefined, undefined, undefined]);
      if (n.id === 'static') expect(n.translation).toBeUndefined();
    }
    expect(new Set(g.nodes.map((n) => n.name)).size).toBe(g.nodes.length);
    expect(Object.keys(info.moves).sort()).toEqual([...want.moves].sort());
    expect(Object.values(info.moves).flatMap((m) => m.nodes).sort()).toEqual(g.nodes.filter((n) => n.id !== 'static').map((n) => n.name).sort());
    for (const a of want.anchors) expect(info.anchors[a], a).toHaveLength(3);
  });
  it('turns its moving parts about sensible pivots', () => {
    for (const [id, m] of Object.entries(info.moves)) {
      const own = g.nodes.filter((n) => n.id === 'move_' + id);
      expect(new Set(own.map((n) => n.at.join())).size, id).toBe(1);
      expect(Math.hypot(...m.axis)).toBeCloseTo(1, 3);
      expect(['lever', 'wheel', 'spin', 'slide', 'needle', 'tilt']).toContain(m.kind);
      expect(m.rest, id).toBe(0); // no rotation at rest
      if (m.kind === 'spin') expect(m.range).toBe(null); else expect(m.range.some((v) => v === 0) || m.kind === 'slide', id).toBe(true);
      const b = box(own.flatMap((n) => n.points()));
      own[0].at.forEach((v, k) => { expect(v, id).toBeGreaterThan(b[0][k] - 0.07); expect(v, id).toBeLessThan(b[1][k] + 0.07); });
      if (m.kind === 'spin' || m.kind === 'wheel') { // round about the axis
        const side = [0, 1, 2].filter((k) => Math.abs(m.axis[k]) < 0.5);
        for (const k of side) expect(Math.abs(b[0][k] + b[1][k] - 2 * own[0].at[k]), id).toBeLessThan(0.08);
      }
    }
  });
  it('has clean geometry with baked shading', () => {
    let lo = 1, hi = 0;
    for (const n of g.nodes) {
      const a = n.prim.attributes, p = g.rows(a.POSITION), q = g.rows(a.NORMAL), u = g.rows(a.TEXCOORD_0), c = g.rows(a.COLOR_0);
      let ok = [q, u, c].every((r) => r.length === p.length) && g.rows(n.prim.indices).every(([i]) => i < p.length);
      p.forEach((_, i) => {
        ok = ok && [...p[i], ...u[i]].every(Number.isFinite) && Math.abs(Math.hypot(...q[i]) - 1) < 0.03 && c[i][0] === c[i][1] && c[i][1] === c[i][2] && c[i][3] === 1;
        lo = Math.min(lo, c[i][0]);
        hi = Math.max(hi, c[i][0]);
      });
      expect(ok, n.name).toBe(true);
    }
    expect(lo).toBeGreaterThan(0.24);
    expect(lo).toBeLessThan(0.45);
    expect(hi).toBeGreaterThan(0.97);
  });
  it('describes its extent, labels and camera', () => {
    for (const k of [0, 1, 2]) { expect(info.bounds[0][k]).toBeCloseTo(all[0][k], 2); expect(info.bounds[1][k]).toBeCloseTo(all[1][k], 2); }
    for (const [id, p] of Object.entries(info.anchors)) p.forEach((v, k) => { expect(v, id).toBeGreaterThan(all[0][k] - 0.35); expect(v, id).toBeLessThan(all[1][k] + 0.35); });
    expect([info.view.az, info.view.el, info.view.dist].every(Number.isFinite)).toBe(true);
    expect(info.view.dist).toBeGreaterThan(2);
  });
  it('stands where the simple version stands and meets the present lines', () => {
    if (want.areas) {
      const out = pts.filter((p) => p[1] < want.floor + 2 && !want.areas.some(([x0, x1, z0, z1]) => p[0] >= x0 - 0.15 && p[0] <= x1 + 0.15 && p[2] >= z0 - 0.15 && p[2] <= z1 + 0.15));
      expect(out.slice(0, 3)).toEqual([]);
      expect(all[0][1]).toBeGreaterThan(want.floor - 0.01);
    }
    for (const j of want.joins) expect(Math.min(...pts.map((p) => Math.hypot(p[0] - j[0], p[1] - j[1], p[2] - j[2]))), j.join()).toBeLessThan(0.2);
  });
});

describe('fit of the close-up models', () => {
  const info = (n) => JSON.parse(readFileSync(ASSETS + `equipment/${n}.json`, 'utf8'));
  it('keeps the heights of the simple top drive', () => {
    const g = readGlb('equipment/top_drive.glb');
    const pivot = (id) => g.nodes.find((n) => n.id === id).at;
    expect(pivot('move_sheaves')[1]).toBeCloseTo(layout.topDrive.sheaveY, 3);
    expect([pivot('move_quill')[0], pivot('move_quill')[2]]).toEqual([0, 0]);
    expect(box(g.nodes.filter((n) => n.id === 'move_quill').flatMap((n) => n.points()))[0][1]).toBeCloseTo(0, 3);
  });
  it('reeves block and crown with vertical ropes on the grooves of both sheave packs', () => {
    const { runs } = info('crown_block').reeving;
    expect(runs).toHaveLength(10);
    for (const [low, high] of runs) {
      expect(low[1]).toBeCloseTo(layout.topDrive.sheaveY, 3);
      expect(high[1]).toBeCloseTo(layout.crownY + 0.75, 3);
      expect(low[0]).toBeCloseTo(high[0], 3);
      expect(Math.abs(low[2] - high[2])).toBeLessThan(0.25);
    }
  });
  it('can hide every simple version', () => {
    for (const id of ['far_crown', 'far_agitators', 'far_hopper', 'far_tank_valves', 'far_standpipe', 'far_fast_line']) expect(rig.nodes.some((n) => n.id === id), id).toBe(true);
    expect(site.nodes.filter((n) => n.id === 'far_choke').map((n) => n.mat)).toEqual(['Site_VC']);
  });
});
