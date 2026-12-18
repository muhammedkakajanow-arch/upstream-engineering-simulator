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

describe('rig detail placements (ROADMAP 1b.1a)', () => {
  it('committed rig_details.json is valid, metric and labelled Class C', () => {
    const m = committedManifest();
    const res = validateDetailsManifest(m);
    expect(res.errors).toEqual([]);
    expect(res.ok).toBe(true);
    expect(m.units).toBe('m');
    expect(m.class).toMatch(/^C\b/);
    expect(res.instances).toBeGreaterThanOrEqual(40);
    for (const kit of Object.values(m.kits)) {
      expect(kit.nominalPipeRadius).toBeGreaterThan(0);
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
    // draw-call budget: one InstancedMesh per kit mesh
    expect(glb.meshes.length).toBeLessThanOrEqual(16);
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
