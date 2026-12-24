// Builds public/assets3d/models/site_nav.bin (walkable surfaces) from the committed GLB files
// and placement manifests (ROADMAP 1d.1). Run after any geometry change:
//     node tools/build_nav.mjs
// test/nav.test.js fails when the nav file no longer matches the models.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { buildNavGrid, encodeNavGrid } from '../src/nav/navGrid.js';
import { PROP_PLACEMENTS, FLOOR_TOOLS } from '../src/scene/props.js';

export const MODELS = fileURLToPath(new URL('../public/assets3d/models/', import.meta.url));
export const SOURCES = ['rig_main.glb', 'detail_kit.glb', 'rig_details.json', 'site_main.glb', 'site_kit.glb', 'site_details.json'];
export const START = [4, 44]; // inside the gate

export function sourceDigest(dir = MODELS) {
  const h = createHash('sha256');
  for (const f of SOURCES) h.update(f).update(readFileSync(dir + f));
  h.update(JSON.stringify([PROP_PLACEMENTS, FLOOR_TOOLS]));
  return h.digest('hex');
}

/** [{ name, tris: Float32Array (9 per triangle, node transform applied) }] */
export function readGlbTriangles(path) {
  const buf = readFileSync(path);
  const jl = buf.readUInt32LE(12);
  const j = JSON.parse(buf.subarray(20, 20 + jl).toString('utf8'));
  const bin = buf.subarray(20 + jl + 8);
  const out = [];
  const V = new THREE.Vector3();
  const visit = (i, parent) => {
    const n = j.nodes[i];
    const m = n.matrix ? new THREE.Matrix4().fromArray(n.matrix) : new THREE.Matrix4().compose(
      new THREE.Vector3(...(n.translation || [0, 0, 0])), new THREE.Quaternion(...(n.rotation || [0, 0, 0, 1])), new THREE.Vector3(...(n.scale || [1, 1, 1])));
    const w = parent.clone().multiply(m);
    if (n.mesh !== undefined) {
      for (const p of j.meshes[n.mesh].primitives) {
        const pa = j.accessors[p.attributes.POSITION];
        const pv = j.bufferViews[pa.bufferView];
        if (pa.componentType !== 5126) throw new Error(path + ': POSITION must be float32');
        const po = (pv.byteOffset || 0) + (pa.byteOffset || 0), ps = pv.byteStride || 12;
        const ia = j.accessors[p.indices];
        const iv = j.bufferViews[ia.bufferView];
        const io = (iv.byteOffset || 0) + (ia.byteOffset || 0);
        const wide = ia.componentType === 5125;
        const tris = new Float32Array(ia.count * 3);
        for (let k = 0; k < ia.count; k++) {
          const v = wide ? bin.readUInt32LE(io + k * 4) : bin.readUInt16LE(io + k * 2);
          V.set(bin.readFloatLE(po + v * ps), bin.readFloatLE(po + v * ps + 4), bin.readFloatLE(po + v * ps + 8)).applyMatrix4(w);
          tris.set([V.x, V.y, V.z], k * 3);
        }
        out.push({ name: n.name || '', tris });
      }
    }
    for (const c of n.children || []) visit(c, w);
  };
  for (const r of j.scenes[j.scene || 0].nodes) visit(r, new THREE.Matrix4());
  return out;
}

export function collectTriangles(dir = MODELS) {
  const parts = [];
  for (const f of ['rig_main.glb', 'site_main.glb']) for (const m of readGlbTriangles(dir + f)) parts.push(m.tris);
  const V = new THREE.Vector3();
  for (const [kitFile, plan] of [['detail_kit.glb', 'rig_details.json'], ['site_kit.glb', 'site_details.json']]) {
    const byKit = {};
    for (const m of readGlbTriangles(dir + kitFile)) (byKit[m.name.split('__')[0]] ||= []).push(m.tris);
    for (const [kit, def] of Object.entries(JSON.parse(readFileSync(dir + plan, 'utf8')).kits)) {
      for (const p of def.instances) {
        const M = new THREE.Matrix4().compose(new THREE.Vector3(p[0], p[1], p[2]), new THREE.Quaternion(p[3], p[4], p[5], p[6]).normalize(), new THREE.Vector3().setScalar(p[7]));
        for (const t of byKit[kit] || []) {
          const o = new Float32Array(t.length);
          for (let k = 0; k < t.length; k += 3) { V.fromArray(t, k).applyMatrix4(M).toArray(o, k); }
          parts.push(o);
        }
      }
    }
  }
  // CC0 props: upright boxes are enough for barrels, crates and bottles
  for (const spots of Object.values(PROP_PLACEMENTS)) {
    for (const [x, z] of spots) {
      const g = new THREE.BoxGeometry(0.6, 0.9, 0.6).toNonIndexed();
      g.translate(x, 0.46, z);
      parts.push(g.attributes.position.array);
    }
  }
  for (const [x, z, w, d, h] of FLOOR_TOOLS) {
    const g = new THREE.BoxGeometry(w, h, d).toNonIndexed();
    g.translate(x, 7.02 + h / 2, z);
    parts.push(g.attributes.position.array);
  }
  const all = new Float32Array(parts.reduce((s, p) => s + p.length, 0));
  let o = 0;
  for (const p of parts) { all.set(p, o); o += p.length; }
  return all;
}

export function buildSiteNav(dir = MODELS) {
  const layout = JSON.parse(readFileSync(dir + 'site_layout.json', 'utf8'));
  const [x0, z0, x1, z1] = layout.holes.water_pit;
  return buildNavGrid(collectTriangles(dir), { start: START, ground: (x, z) => !(x > x0 - 0.6 && x < x1 + 0.6 && z > z0 - 0.6 && z < z1 + 0.6) });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const t = Date.now();
  const g = buildSiteNav();
  const buf = encodeNavGrid(g);
  writeFileSync(MODELS + 'site_nav.bin', Buffer.from(buf));
  writeFileSync(MODELS + 'site_nav.json', JSON.stringify({ schema: 'use.site-nav/1', class: 'C (illustrative)', sources: SOURCES, digest: sourceDigest() }, null, 1) + '\n');
  let n = 0;
  for (const b of g.ground) for (let k = b; k; k &= k - 1) n += 1;
  console.log(`site_nav.bin: ${(buf.byteLength / 1024).toFixed(0)} KB, ground ${n} cells, raised ${g.index.length} cells, ${Date.now() - t} ms`);
}
