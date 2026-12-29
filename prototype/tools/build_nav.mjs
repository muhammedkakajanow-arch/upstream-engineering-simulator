// Builds the walkable surfaces from the committed GLB files and placement manifests (ROADMAP 1d.1):
// public/assets3d/models/site_nav.bin for the land rig, public/assets3d/offshore/jackup_nav.bin for the
// jack-up rig (1g.3), platform_nav.bin beside it for the production platform (1g.4). Run after any
// geometry change:
//     node tools/build_nav.mjs            or, for one of them:  node tools/build_nav.mjs site|jackup|platform
// test/nav.test.js, test/jackup.test.js and test/platform.test.js fail when a nav file no longer matches the models.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { buildNavGrid, encodeNavGrid } from '../src/nav/navGrid.js';
import { PROP_PLACEMENTS, FLOOR_TOOLS } from '../src/scene/props.js';
import { BRIDGE, PLATFORM_AT } from '../src/scene/offshore/layout.js';
import { laddersOf } from '../src/nav/ladders.js';

export const MODELS = fileURLToPath(new URL('../public/assets3d/models/', import.meta.url));
export const SOURCES = ['rig_main.glb', 'detail_kit.glb', 'rig_details.json', 'site_main.glb', 'site_kit.glb', 'site_details.json'];
export const START = [4, 44]; // inside the gate
/** Floors at the upper ends of ladders: nobody gets there on foot. */
const heads = (place) => laddersOf(place).map((l) => [l.land[0], l.top, l.land[1]]);
export const OFFSHORE = fileURLToPath(new URL('../public/assets3d/offshore/', import.meta.url));
const WELLHEAD_SOURCES = ['offshore/wellhead_main.glb', 'offshore/wellhead_bridge.glb', 'offshore/wellhead_details.json', 'offshore/wellhead_fittings.json'];
export const JACKUP_SOURCES = ['offshore/jackup_main.glb', 'offshore/offshore_kit.glb', 'offshore/jackup_details.json', 'models/detail_kit.glb', 'offshore/jackup_fittings.json', ...WELLHEAD_SOURCES,
  'offshore/platform_main.glb', 'offshore/platform_kit.glb', 'offshore/platform_details.json', 'offshore/platform_fittings.json'];
export const JACKUP_START = [48, -26]; // main deck beside the forward leg
export const PLATFORM_SOURCES = ['offshore/platform_main.glb', 'offshore/platform_kit.glb', 'offshore/platform_details.json', 'offshore/offshore_kit.glb', 'offshore/platform_shared.json', 'models/detail_kit.glb', 'offshore/platform_fittings.json'];
export const PLATFORM_START = [5.2, -13.9]; // lane along the edge of the lower deck

export function sourceDigest(dir = MODELS) {
  const h = createHash('sha256');
  for (const f of SOURCES) h.update(f).update(readFileSync(dir + f));
  h.update(JSON.stringify([PROP_PLACEMENTS, FLOOR_TOOLS]));
  return h.digest('hex');
}

export function jackupDigest(root = MODELS + '../') {
  const h = createHash('sha256');
  for (const f of JACKUP_SOURCES) h.update(f).update(readFileSync(root + f));
  h.update(JSON.stringify([FLOOR_TOOLS, PLATFORM_AT, BRIDGE]));
  return h.digest('hex');
}

export function platformDigest(root = MODELS + '../') {
  const h = createHash('sha256');
  for (const f of PLATFORM_SOURCES) h.update(f).update(readFileSync(root + f));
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

/** Triangles of the models and of the repeated parts: mains: files, kits: [[kit file, placements]]. */
function modelTriangles(dir, mains, kits, without = null) {
  const parts = [];
  for (const f of mains) for (const m of readGlbTriangles(dir + f)) if (!without || !without.test(m.name)) parts.push(m.tris);
  const V = new THREE.Vector3();
  for (const [kitFile, plan] of kits) {
    const byKit = {};
    for (const m of readGlbTriangles(dir + kitFile)) if (!without || !without.test(m.name)) (byKit[m.name.split('__')[0]] ||= []).push(m.tris);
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
  return parts;
}
/** Tools on the drill floor, simple boxes; the same on both rigs. */
const floorTools = () => FLOOR_TOOLS.map(([x, z, w, d, h]) => new THREE.BoxGeometry(w, h, d).toNonIndexed().translate(x, 7.02 + h / 2, z).attributes.position.array);
const join = (parts) => {
  const all = new Float32Array(parts.reduce((s, p) => s + p.length, 0));
  let o = 0;
  for (const p of parts) { all.set(p, o); o += p.length; }
  return all;
};

export function collectTriangles(dir = MODELS) {
  const parts = modelTriangles(dir, ['rig_main.glb', 'site_main.glb'], [['detail_kit.glb', 'rig_details.json'], ['site_kit.glb', 'site_details.json']]);
  // CC0 props: upright boxes are enough for barrels, crates and bottles
  for (const spots of Object.values(PROP_PLACEMENTS)) {
    for (const [x, z] of spots) {
      const g = new THREE.BoxGeometry(0.6, 0.9, 0.6).toNonIndexed();
      g.translate(x, 0.46, z);
      parts.push(g.attributes.position.array);
    }
  }
  parts.push(...floorTools());
  return join(parts);
}

export function buildSiteNav(dir = MODELS) {
  const layout = JSON.parse(readFileSync(dir + 'site_layout.json', 'utf8'));
  const [x0, z0, x1, z1] = layout.holes.water_pit;
  return buildNavGrid(collectTriangles(dir), { start: START, ground: (x, z) => !(x > x0 - 0.6 && x < x1 + 0.6 && z > z0 - 0.6 && z < z1 + 0.6) });
}

export function collectJackup(root = MODELS + '../') {
  const parts = modelTriangles(root, ['offshore/jackup_main.glb'], [['offshore/offshore_kit.glb', 'offshore/jackup_details.json'], ['models/detail_kit.glb', 'offshore/jackup_fittings.json']]);
  parts.push(...floorTools());
  return join(parts);
}
/** The wellhead platform beside the rig, with its bridge (1h.3). */
export function collectWellhead(root = MODELS + '../') {
  return join(modelTriangles(root, ['offshore/wellhead_main.glb', 'offshore/wellhead_bridge.glb'], [['offshore/platform_kit.glb', 'offshore/wellhead_details.json'], ['models/detail_kit.glb', 'offshore/wellhead_fittings.json']]));
}
/** The strip of the production platform where the bridge ends, with its rail open there. */
export function collectBridgeEnd(root = MODELS + '../') {
  const [ax, , az] = PLATFORM_AT, from = BRIDGE.x[0] - 5;
  const parts = modelTriangles(root, ['offshore/platform_main.glb'], [['offshore/platform_kit.glb', 'offshore/platform_details.json'], ['models/detail_kit.glb', 'offshore/platform_fittings.json']], /^bridge_gate/);
  const near = [];
  for (const t of parts) {
    for (let k = 0; k < t.length; k += 9) {
      if (Math.max(t[k], t[k + 3], t[k + 6]) + ax < from) continue;
      for (let i = 0; i < 9; i += 3) near.push(t[k + i] + ax, t[k + i + 1], t[k + i + 2] + az);
    }
  }
  return Float32Array.from(near);
}
/**
 * The jack-up rig: from the pump room in the hull to the helideck, over the wellhead platform and its bridge up to the
 * first metres of the production platform; there is no ground outside it.
 */
export function buildJackupNav(root = MODELS + '../') {
  const triangles = join([collectJackup(root), collectWellhead(root), collectBridgeEnd(root)]);
  return buildNavGrid(triangles, { start: JACKUP_START, seeds: heads('jackup'), ground: () => false, minFloor: -10.8, minX: BRIDGE.x[0] - 4.05, maxX: 96, minZ: -36, maxZ: 36 });
}

/** Counted from the middle of the lower deck, as the model is. */
export function collectPlatform(root = MODELS + '../') {
  return join(modelTriangles(root, ['offshore/platform_main.glb'], [['offshore/platform_kit.glb', 'offshore/platform_details.json'], ['offshore/offshore_kit.glb', 'offshore/platform_shared.json'], ['models/detail_kit.glb', 'offshore/platform_fittings.json']]));
}
/** The production platform: from the boat landing to the helideck. */
export function buildPlatformNav(root = MODELS + '../') {
  return buildNavGrid(collectPlatform(root), { start: PLATFORM_START, seeds: heads('platform'), ground: () => false, minFloor: -18, minX: -31.5, maxX: 39, minZ: -20, maxZ: 20 });
}

const LIGHT_PARTS = {
  site: [['models/rig_main.glb', 'models/site_main.glb'], [['models/detail_kit.glb', 'models/rig_details.json'], ['models/site_kit.glb', 'models/site_details.json']]],
  jackup: [['offshore/jackup_main.glb', 'offshore/wellhead_main.glb', 'offshore/wellhead_bridge.glb'], [['offshore/offshore_kit.glb', 'offshore/jackup_details.json'], ['models/detail_kit.glb', 'offshore/jackup_fittings.json'], ['offshore/platform_kit.glb', 'offshore/wellhead_details.json'], ['models/detail_kit.glb', 'offshore/wellhead_fittings.json']]],
  platform: [['offshore/platform_main.glb'], [['offshore/platform_kit.glb', 'offshore/platform_details.json'], ['offshore/offshore_kit.glb', 'offshore/platform_shared.json'], ['models/detail_kit.glb', 'offshore/platform_fittings.json']]],
};
/** Digest of the model files that the light of a place was worked out from. */
export function lightDigest(place, root = MODELS + '../') {
  const h = createHash('sha256');
  for (const f of new Set(LIGHT_PARTS[place].flat(2))) h.update(f).update(readFileSync(root + f));
  return h.digest('hex');
}
/** For tools/build_light.mjs: what stops light, what lets a part of it through, and what shines; glass is left out. */
export function lightParts(place, root = MODELS + '../') {
  const pick = (without) => join(modelTriangles(root, ...LIGHT_PARTS[place], without));
  return { solid: pick(/Glass|Window|Grating/), open: pick(/^(?!.*Grating)/), lamps: pick(/^(?!.*__Lamp$)/) };
}

const PLACES = {
  site: { build: buildSiteNav, bin: MODELS + 'site_nav.bin', info: () => ({ schema: 'use.site-nav/1', class: 'C (illustrative)', sources: SOURCES, digest: sourceDigest() }) },
  jackup: { build: buildJackupNav, bin: OFFSHORE + 'jackup_nav.bin', info: () => ({ schema: 'use.site-nav/1', class: 'C (illustrative)', sources: JACKUP_SOURCES, digest: jackupDigest() }) },
  platform: { build: buildPlatformNav, bin: OFFSHORE + 'platform_nav.bin', info: () => ({ schema: 'use.site-nav/1', class: 'C (illustrative)', sources: PLATFORM_SOURCES, digest: platformDigest() }) },
};
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const [name, p] of Object.entries(PLACES)) {
    if (process.argv[2] && process.argv[2] !== name) continue;
    const t = Date.now();
    const g = p.build();
    const buf = encodeNavGrid(g);
    writeFileSync(p.bin, Buffer.from(buf));
    writeFileSync(p.bin.replace('.bin', '.json'), JSON.stringify(p.info(), null, 1) + '\n');
    let n = 0;
    for (const b of g.ground) for (let k = b; k; k &= k - 1) n += 1;
    console.log(`${name}_nav.bin: ${(buf.byteLength / 1024).toFixed(0)} KB, ground ${n} cells, raised ${g.index.length} cells, ${Date.now() - t} ms`);
  }
}
