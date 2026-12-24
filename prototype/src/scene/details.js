// Instanced detail parts (ROADMAP 1b.1a): valves, flanges, unions, pipe stands, gauges;
// 1b.1b adds cable-tray segments, tray stands, junction boxes and floodlights; 1b.1c adds
// handrail posts and ladder-cage segments; 1b.1d adds tool boxes, drums, crates, pallets and
// storage boxes.
//
// detail_kit.glb holds each small part ONCE at the origin, one mesh per
// "<kit>__<material>". rig_details.json lists where each kit part is placed.
// Every "<kit>__<material>" mesh becomes ONE THREE.InstancedMesh, so the draw-call
// cost is fixed by the number of kit meshes, not by how many fittings are placed.
//
// Presentation layer only: positions and shapes are ILLUSTRATIVE (Class C) and carry
// no engineering meaning. Nothing here reads or writes simulation state.
import * as THREE from 'three';

export const DETAILS_SCHEMA = 'use.rig-details/1';
const NAME_RE = /^[a-z][a-z0-9_]*$/;
// Sanity bounds for placements (metres, three.js coords). The site pad is ~96 x 72 m.
const SITE_HALF_EXTENT = 200;
const MAX_Y = 100;

function isFiniteNumber(v) {
  return typeof v === 'number' && Number.isFinite(v);
}

/** Validate a parsed rig_details.json. Returns { ok, errors, instances }. */
export function validateDetailsManifest(m) {
  const errors = [];
  if (!m || typeof m !== 'object') return { ok: false, errors: ['manifest is not an object'], instances: 0 };
  if (m.schema !== DETAILS_SCHEMA) errors.push(`schema must be "${DETAILS_SCHEMA}"`);
  if (m.units !== 'm') errors.push('units must be "m"');
  if (!/^[ABC]\b/.test(String(m.class || ''))) errors.push('class must start with A, B or C');
  if (!m.kits || typeof m.kits !== 'object' || Array.isArray(m.kits)) {
    errors.push('kits must be an object');
    return { ok: false, errors, instances: 0 };
  }
  const lowest = isFiniteNumber(m.lowest) ? m.lowest : -1; // legs of an offshore rig stand on the seabed
  let instances = 0;
  for (const [name, kit] of Object.entries(m.kits)) {
    if (!NAME_RE.test(name)) errors.push(`kit name "${name}" is not a stable id (a-z, 0-9, _)`);
    if (!kit || !Array.isArray(kit.instances)) {
      errors.push(`${name}: instances must be an array`);
      continue;
    }
    kit.instances.forEach((p, i) => {
      const where = `${name}[${i}]`;
      if (!Array.isArray(p) || p.length !== 8 || !p.every(isFiniteNumber)) {
        errors.push(`${where}: placement must be 8 finite numbers`);
        return;
      }
      const qLen = Math.hypot(p[3], p[4], p[5], p[6]);
      if (Math.abs(qLen - 1) > 1e-3) errors.push(`${where}: quaternion is not unit length (${qLen.toFixed(4)})`);
      if (!(p[7] > 0)) errors.push(`${where}: scale must be > 0`);
      if (Math.abs(p[0]) > SITE_HALF_EXTENT || Math.abs(p[2]) > SITE_HALF_EXTENT || p[1] < lowest || p[1] > MAX_Y) {
        errors.push(`${where}: position outside the site bounds`);
      }
    });
    instances += kit.instances.length;
  }
  return { ok: errors.length === 0, errors, instances };
}

const _p = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();

/** [x, y, z, qx, qy, qz, qw, s] -> Matrix4 (translation * rotation * uniform scale). */
export function placementMatrix(p, out = new THREE.Matrix4()) {
  _p.set(p[0], p[1], p[2]);
  _q.set(p[3], p[4], p[5], p[6]).normalize();
  _s.setScalar(p[7]);
  return out.compose(_p, _q, _s);
}

/** Kit id from a mesh name "<kit>__<material>" (the GLTF loader may append "_1" etc.). */
export function kitIdOf(name) {
  const i = String(name || '').indexOf('__');
  return i > 0 ? name.slice(0, i) : null;
}

function triangleCount(geometry) {
  const idx = geometry.index;
  return Math.floor((idx ? idx.count : geometry.attributes.position.count) / 3);
}

/**
 * Build one InstancedMesh per kit mesh.
 * @param {THREE.Object3D} kitRoot loaded detail_kit scene
 * @param {object} manifest parsed rig_details.json (validated here)
 * @returns {{ group: THREE.Group, stats: { kits, instances, drawCalls, triangles, missing: string[] } }}
 */
export function buildInstancedDetails(kitRoot, manifest) {
  const check = validateDetailsManifest(manifest);
  if (!check.ok) throw new Error('invalid rig_details.json: ' + check.errors.slice(0, 3).join('; '));
  kitRoot.updateMatrixWorld(true);
  const meshesByKit = new Map();
  kitRoot.traverse((o) => {
    if (!o.isMesh) return;
    const kit = kitIdOf(o.name);
    if (!kit) return;
    if (!meshesByKit.has(kit)) meshesByKit.set(kit, []);
    meshesByKit.get(kit).push(o);
  });

  const group = new THREE.Group();
  group.name = 'details';
  const stats = { kits: 0, instances: 0, drawCalls: 0, triangles: 0, missing: [] };
  const m4 = new THREE.Matrix4();
  for (const [kit, def] of Object.entries(manifest.kits)) {
    const n = def.instances.length;
    if (n === 0) continue;
    const meshes = meshesByKit.get(kit);
    if (!meshes || meshes.length === 0) {
      stats.missing.push(kit);
      continue;
    }
    stats.kits += 1;
    stats.instances += n;
    for (const mesh of meshes) {
      const im = new THREE.InstancedMesh(mesh.geometry, mesh.material, n);
      im.name = mesh.name;
      for (let i = 0; i < n; i++) {
        placementMatrix(def.instances[i], m4).multiply(mesh.matrixWorld);
        im.setMatrixAt(i, m4);
      }
      im.instanceMatrix.needsUpdate = true;
      im.castShadow = def.shadow !== false;
      im.receiveShadow = true;
      im.computeBoundingSphere();
      group.add(im);
      stats.drawCalls += 1;
      stats.triangles += triangleCount(mesh.geometry) * n;
    }
  }
  return { group, stats };
}
