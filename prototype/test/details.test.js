import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { DETAILS_SCHEMA, validateDetailsManifest, placementMatrix, kitIdOf, buildInstancedDetails } from '../src/scene/details.js';

const MODELS = fileURLToPath(new URL('../public/assets3d/models/', import.meta.url));
const committedManifest = () => JSON.parse(readFileSync(MODELS + 'rig_details.json', 'utf8'));

// Minimal GLB reader: returns the JSON chunk (node/material names) without three's loader.
function readGlbJson(path) {
  const buf = readFileSync(path);
  expect(buf.readUInt32LE(0)).toBe(0x46546c67); // 'glTF'
  expect(buf.readUInt32LE(4)).toBe(2);
  const len = buf.readUInt32LE(12);
  expect(buf.readUInt32LE(16)).toBe(0x4e4f534a); // 'JSON'
  return JSON.parse(buf.subarray(20, 20 + len).toString('utf8'));
}

const Q90Y = [0, Math.SQRT1_2, 0, Math.SQRT1_2]; // +90 deg about +Y: local +X -> world -Z
const NON_PIPE_KITS = ['cable_tray', 'tray_stand', 'junction_box', 'floodlight', 'rail_post', 'cage_seg'];
const CAGE_SEG = 0.9; // cage_seg length at scale 1 (build_rig.py)
const STAND_H = 0.55; // tray rung plane above grade for a tray_stand at scale 1 (build_rig.py)
const TRAY_HALF_LEN = 1.0; // cable_tray segment half-length at scale 1

// local axis of a placement in world space
function axisOf(p, local) {
  const q = new THREE.Quaternion(p[3], p[4], p[5], p[6]).normalize();
  return new THREE.Vector3(...local).applyQuaternion(q);
}
// world point -> placement-local coordinates (unscaled)
function toLocal(p, world) {
  const q = new THREE.Quaternion(p[3], p[4], p[5], p[6]).normalize().invert();
  return new THREE.Vector3(...world).sub(new THREE.Vector3(p[0], p[1], p[2])).applyQuaternion(q).divideScalar(p[7]);
}

function manifest(kits) {
  return { schema: DETAILS_SCHEMA, units: 'm', class: 'C (illustrative)', kits };
}

function kitScene() {
  const root = new THREE.Group();
  const add = (name, material, x = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), material);
    m.name = name;
    m.position.x = x;
    root.add(m);
    return m;
  };
  const red = new THREE.MeshStandardMaterial({ name: 'Paint_Red' });
  const grey = new THREE.MeshStandardMaterial({ name: 'Paint_Grey' });
  add('valve__Paint_Grey', grey);
  add('valve__Paint_Red', red, 0.5);
  add('stand__Paint_Grey', grey);
  add('loose_mesh_without_kit_id', grey);
  return root;
}

describe('rig detail placements (ROADMAP 1b.1a, 1b.1b)', () => {
  it('committed rig_details.json is valid, metric and labelled Class C', () => {
    const m = committedManifest();
    const res = validateDetailsManifest(m);
    expect(res.errors).toEqual([]);
    expect(res.ok).toBe(true);
    expect(m.units).toBe('m');
    expect(m.class).toMatch(/^C\b/);
    expect(res.instances).toBeGreaterThanOrEqual(40);
    for (const [id, kit] of Object.entries(m.kits)) {
      // pipe fittings are sized by line radius; the 1b.1b power/lighting parts are not pipe fittings
      if (NON_PIPE_KITS.includes(id)) expect(kit.nominalPipeRadius, id).toBe(null);
      else expect(kit.nominalPipeRadius, id).toBeGreaterThan(0);
      expect(typeof kit.description).toBe('string');
      expect(kit.trianglesPerInstance).toBeGreaterThan(0);
      for (const p of kit.instances) expect(p[1]).toBeGreaterThanOrEqual(0); // nothing below grade
    }
  });

  it('every placed kit part has geometry in detail_kit.glb and avoids animated Line_* materials', () => {
    const m = committedManifest();
    const glb = readGlbJson(MODELS + m.kitFile);
    const kitsInGlb = new Set(glb.nodes.map((n) => kitIdOf(n.name)).filter(Boolean));
    for (const [kit, def] of Object.entries(m.kits)) {
      if (def.instances.length) expect(kitsInGlb.has(kit), kit).toBe(true);
    }
    for (const mat of glb.materials) expect(mat.name).not.toMatch(/^Line_/);
    // draw-call budget: one InstancedMesh per kit mesh. 1b.1a used 13, 1b.1b adds 7 (tray,
    // tray stand, junction box, floodlight), 1b.1c adds 2 (rail post, cage segment); the budget
    // of 24 leaves room for 1b.1d.
    expect(glb.meshes.length).toBeLessThanOrEqual(24);
  });

  it('rejects malformed manifests', () => {
    expect(validateDetailsManifest(null).ok).toBe(false);
    expect(validateDetailsManifest({ ...manifest({}), schema: 'other/1' }).ok).toBe(false);
    expect(validateDetailsManifest({ ...manifest({}), units: 'ft' }).ok).toBe(false);
    expect(validateDetailsManifest({ ...manifest({}), class: 'verified' }).ok).toBe(false);
    expect(validateDetailsManifest(manifest([])).ok).toBe(false);
    const bad = (p) => validateDetailsManifest(manifest({ valve: { instances: [p] } }));
    expect(bad([0, 0, 0, 0, 0, 0, 1, 1]).ok).toBe(true);
    expect(bad([0, 0, 0, 0, 0, 0, 1]).ok).toBe(false); // 7 numbers
    expect(bad([0, NaN, 0, 0, 0, 0, 1, 1]).ok).toBe(false);
    expect(bad([0, 0, 0, 0, 0, 0, 2, 1]).ok).toBe(false); // non-unit quaternion
    expect(bad([0, 0, 0, 0, 0, 0, 1, 0]).ok).toBe(false); // zero scale
    expect(bad([500, 0, 0, 0, 0, 0, 1, 1]).ok).toBe(false); // off site
    expect(validateDetailsManifest(manifest({ 'Valve Gate': { instances: [] } })).ok).toBe(false); // display name as id
  });

  it('placementMatrix applies translation, rotation and uniform scale', () => {
    const m = placementMatrix([1, 2, 3, ...Q90Y, 2]);
    const v = new THREE.Vector3(1, 0, 0).applyMatrix4(m);
    expect(v.x).toBeCloseTo(1, 6);
    expect(v.y).toBeCloseTo(2, 6);
    expect(v.z).toBeCloseTo(1, 6); // 3 + 2 * (-1)
    const up = new THREE.Vector3(0, 1, 0).applyMatrix4(m);
    expect(up.toArray().map((x) => +x.toFixed(6))).toEqual([1, 4, 3]);
  });

  it('kitIdOf extracts the kit id from "<kit>__<material>" names', () => {
    expect(kitIdOf('valve_gate__Paint_Grey')).toBe('valve_gate');
    expect(kitIdOf('valve_gate__Paint_Grey_1')).toBe('valve_gate');
    expect(kitIdOf('rig')).toBe(null);
    expect(kitIdOf('__x')).toBe(null);
    expect(kitIdOf(undefined)).toBe(null);
  });

  it('builds one InstancedMesh per kit mesh, composing placement with the mesh transform', () => {
    const plan = manifest({
      valve: { shadow: false, instances: [[10, 0, 0, 0, 0, 0, 1, 1], [0, 0, 5, ...Q90Y, 2], [0, 1, 0, 0, 0, 0, 1, 1]] },
      stand: { instances: [] },
      ghost: { instances: [[0, 0, 0, 0, 0, 0, 1, 1]] },
    });
    const { group, stats } = buildInstancedDetails(kitScene(), plan);
    expect(group.children).toHaveLength(2);
    expect(stats).toEqual({ kits: 1, instances: 3, drawCalls: 2, triangles: 2 * 12 * 3, missing: ['ghost'] });
    for (const im of group.children) {
      expect(im.isInstancedMesh).toBe(true);
      expect(im.count).toBe(3);
      expect(im.castShadow).toBe(false);
      expect(im.receiveShadow).toBe(true);
      expect(im.boundingSphere).not.toBe(null);
    }
    const red = group.children.find((c) => c.name === 'valve__Paint_Red');
    const m = new THREE.Matrix4();
    red.getMatrixAt(1, m);
    const o = new THREE.Vector3().applyMatrix4(m);
    // mesh offset (0.5, 0, 0) -> rotated to -Z, scaled x2, then moved to (0, 0, 5)
    expect(o.x).toBeCloseTo(0, 6);
    expect(o.z).toBeCloseTo(4, 6);
  });

  it('defaults to casting shadows and refuses an invalid plan', () => {
    const { group } = buildInstancedDetails(kitScene(), manifest({ stand: { instances: [[0, 0, 0, 0, 0, 0, 1, 1]] } }));
    expect(group.children).toHaveLength(1);
    expect(group.children[0].castShadow).toBe(true);
    expect(() => buildInstancedDetails(kitScene(), manifest({ stand: { instances: [[0, 0, 0]] } }))).toThrow(/invalid rig_details/);
  });

  describe('power and lighting placements (ROADMAP 1b.1b)', () => {
    const m = committedManifest();
    const inst = (k) => m.kits[k].instances;

    it('places cable trays, stands, junction boxes and floodlights', () => {
      expect(inst('cable_tray').length).toBeGreaterThanOrEqual(40);
      expect(inst('tray_stand').length).toBeGreaterThanOrEqual(30);
      expect(inst('junction_box').length).toBeGreaterThanOrEqual(10);
      expect(inst('floodlight').length).toBeGreaterThanOrEqual(20);
    });

    it('tray segments are close to unit scale and either level or vertical risers', () => {
      for (const p of inst('cable_tray')) {
        expect(p[7]).toBeGreaterThanOrEqual(0.8);
        expect(p[7]).toBeLessThanOrEqual(1.25);
        const run = axisOf(p, [1, 0, 0]);
        if (Math.abs(p[1] - STAND_H) < 1e-3) {
          expect(Math.abs(run.y)).toBeLessThan(1e-3); // level ground run...
          expect(axisOf(p, [0, 1, 0]).y).toBeGreaterThan(0.999); // ...open side up
        } else {
          expect(Math.abs(run.y)).toBeGreaterThan(0.999); // riser
        }
      }
    });

    it('every tray stand is upright, stands on grade and carries a level tray segment', () => {
      const level = inst('cable_tray').filter((p) => Math.abs(p[1] - STAND_H) < 1e-3);
      for (const st of inst('tray_stand')) {
        expect(st[7]).toBe(1);
        expect(axisOf(st, [0, 1, 0]).y).toBeGreaterThan(0.999);
        expect(st[1] - STAND_H * st[7]).toBeCloseTo(0, 3); // foot on grade
        const carried = level.some((t) => {
          const l = toLocal(t, [st[0], st[1], st[2]]);
          return Math.abs(l.x) <= TRAY_HALF_LEN + 1e-3 && Math.abs(l.y) < 1e-3 && Math.abs(l.z) < 0.05;
        });
        expect(carried, `stand at ${st.slice(0, 3)}`).toBe(true);
      }
    });

    it('floodlights are mounted high and aim level or downwards; junction boxes are upright', () => {
      for (const p of inst('floodlight')) {
        expect(p[1]).toBeGreaterThan(2);
        expect(axisOf(p, [1, 0, 0]).y).toBeLessThanOrEqual(0.05);
      }
      for (const p of inst('junction_box')) {
        expect(p[1]).toBeGreaterThan(0.5);
        expect(axisOf(p, [0, 1, 0]).y).toBeGreaterThan(0.999);
        expect(Math.abs(axisOf(p, [0, 0, 1]).y)).toBeLessThan(1e-3); // door faces sideways
      }
    });
  });

  describe('access placements (ROADMAP 1b.1c)', () => {
    const m = committedManifest();
    const inst = (k) => m.kits[k].instances;

    it('handrail posts are upright, near unit scale and never doubled at a corner', () => {
      const posts = inst('rail_post');
      expect(posts.length).toBeGreaterThanOrEqual(120);
      const seen = new Set();
      for (const p of posts) {
        expect(axisOf(p, [0, 1, 0]).y).toBeGreaterThan(0.999);
        expect(p[7]).toBeGreaterThanOrEqual(0.85);
        expect(p[7]).toBeLessThanOrEqual(1.1);
        const key = [p[0], p[1], p[2]].map((v) => v.toFixed(2)).join(',');
        expect(seen.has(key), `second post at ${key}`).toBe(false);
        seen.add(key);
      }
    });

    it('cage segments follow a near-vertical ladder, climber side outwards, without gaps', () => {
      const segs = inst('cage_seg');
      expect(segs.length).toBeGreaterThanOrEqual(30);
      const runs = new Map(); // one run per ladder, keyed by its z centre line
      for (const p of segs) {
        const along = axisOf(p, [0, 1, 0]);
        const out = axisOf(p, [1, 0, 0]);
        expect(along.y).toBeGreaterThan(0.99);
        expect(out.x).toBeLessThan(-0.99); // both caged ladders are climbed from the west
        expect(p[1]).toBeGreaterThan(2); // cages start above head height over the ladder foot
        const key = p[2].toFixed(2);
        if (!runs.has(key)) runs.set(key, []);
        runs.get(key).push(p);
      }
      expect(runs.size).toBe(2); // mast ladder and tank ladder
      for (const run of runs.values()) {
        run.sort((a, b) => a[1] - b[1]);
        for (let i = 1; i < run.length; i++) {
          const top = new THREE.Vector3(0, CAGE_SEG * run[i - 1][7], 0)
            .applyQuaternion(new THREE.Quaternion(...run[i - 1].slice(3, 7)).normalize())
            .add(new THREE.Vector3(...run[i - 1].slice(0, 3)));
          expect(top.distanceTo(new THREE.Vector3(...run[i].slice(0, 3)))).toBeLessThan(0.01);
        }
      }
    });
  });

  it('builds the committed plan against a stand-in kit with no missing parts', () => {
    const m = committedManifest();
    const root = new THREE.Group();
    for (const kit of Object.keys(m.kits)) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), new THREE.MeshBasicMaterial());
      mesh.name = kit + '__Paint_Grey';
      root.add(mesh);
    }
    const { stats } = buildInstancedDetails(root, m);
    expect(stats.missing).toEqual([]);
    expect(stats.instances).toBe(validateDetailsManifest(m).instances);
  });
});
