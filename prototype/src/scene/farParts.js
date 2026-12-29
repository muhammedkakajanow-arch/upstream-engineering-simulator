// Simple machines of the site model that step aside for their detailed twins (ROADMAP 1e.3 / 1e.4).
// The rig file holds every simple machine as separate nodes `far_<name>__<Material>`. Drawing them
// one by one would cost dozens of draw calls, so all fixed parts of one material are joined into
// one mesh (a wall `cover_<name>__...` that a lesson takes away too); hiding a machine only rebuilds the index list of the materials it uses.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const FIXED = /^(static|(?:far|cover)_[a-z0-9_]+?)__/;
const groupOf = (name) => name.split('__')[0];

/** Index list of the parts that are not hidden. parts: [{ group, start, count }], full: all indices. */
export function visibleIndex(full, parts, hidden) {
  const on = parts.filter((p) => !hidden.has(p.group));
  const out = new full.constructor(on.reduce((n, p) => n + p.count, 0));
  let o = 0;
  for (const p of on) { out.set(full.subarray(p.start, p.start + p.count), o); o += p.count; }
  return out;
}

/** Joins the fixed parts below `root`. Returns { hide(names), copyOf(names), groups, stats }. */
export function joinFarParts(root) {
  const byMaterial = new Map();
  const loose = new Map(); // nodes that stay on their own but belong to a machine (piston rods, shaker deck)
  let before = 0;
  root.traverse((o) => {
    if (!o.isMesh) return;
    before += 1;
    if (FIXED.test(o.name)) { const k = o.material.name; byMaterial.set(k, [...(byMaterial.get(k) || []), o]); } else {
      const g = groupOf(o.name);
      loose.set(g, [...(loose.get(g) || []), o]);
    }
  });
  root.updateWorldMatrix(true, false);
  const home = root.matrixWorld.clone().invert(); // the joined mesh hangs on the root, wherever that stands
  const joined = [];
  const users = new Map(); // group -> joined meshes that contain it
  for (const [name, list] of byMaterial) {
    if (list.length === 1 && list[0].name.startsWith('static')) continue;
    const geoms = list.map((o) => { o.updateWorldMatrix(true, false); const g = o.geometry.index ? o.geometry : o.geometry.clone().setIndex([...Array(o.geometry.attributes.position.count).keys()]), m = home.clone().multiply(o.matrixWorld); return m.equals(new THREE.Matrix4()) ? g : g.clone().applyMatrix4(m); });
    const geometry = mergeGeometries(geoms, false);
    if (!geometry) { for (const o of list) { const g = groupOf(o.name); loose.set(g, [...(loose.get(g) || []), o]); } continue; }
    const parts = [];
    let at = 0;
    list.forEach((o, i) => { parts.push({ group: groupOf(o.name), start: at, count: geoms[i].index.count }); at += geoms[i].index.count; });
    const mesh = new THREE.Mesh(geometry, list[0].material);
    mesh.name = 'joined__' + name;
    mesh.castShadow = list[0].castShadow;
    mesh.receiveShadow = list[0].receiveShadow;
    for (const o of list) o.removeFromParent();
    root.add(mesh);
    const entry = { mesh, parts, full: geometry.index.array, key: '' };
    joined.push(entry);
    for (const p of parts) users.set(p.group, [...(users.get(p.group) || []), entry]);
  }
  let hidden = new Set();
  /** Shows everything except the named groups. Cheap when nothing changes. */
  function hide(names) {
    const next = new Set(names);
    if (next.size === hidden.size && [...next].every((n) => hidden.has(n))) return false;
    hidden = next;
    for (const e of joined) {
      const key = e.parts.filter((p) => hidden.has(p.group)).map((p) => p.group).join();
      if (key === e.key) continue;
      e.key = key;
      e.mesh.geometry.dispose(); // the index buffer changes its size
      e.mesh.geometry.setIndex(new THREE.BufferAttribute(key ? visibleIndex(e.full, e.parts, hidden) : e.full, 1));
      e.mesh.visible = e.mesh.geometry.index.count > 0;
    }
    for (const [g, list] of loose) for (const o of list) o.visible = !hidden.has(g);
    return true;
  }
  /** Meshes of the named machines alone, one per material, that can be moved while `hide` leaves out the originals. They share the vertices with them. */
  function copyOf(names) {
    const wanted = new Set(names), out = [];
    for (const e of joined) {
      const parts = e.parts.filter((p) => wanted.has(p.group));
      if (!parts.length) continue;
      const geometry = new THREE.BufferGeometry(), index = visibleIndex(e.full, parts, new Set());
      for (const [k, a] of Object.entries(e.mesh.geometry.attributes)) geometry.setAttribute(k, a);
      geometry.setIndex(new THREE.BufferAttribute(index, 1));
      geometry.boundingSphere = new THREE.Sphere().setFromPoints([...index].map((i) => new THREE.Vector3().fromBufferAttribute(geometry.attributes.position, i)));
      const mesh = new THREE.Mesh(geometry, e.mesh.material);
      mesh.name = e.mesh.name.replace('joined__', 'copy__');
      mesh.castShadow = e.mesh.castShadow;
      mesh.receiveShadow = e.mesh.receiveShadow;
      out.push(mesh);
    }
    for (const n of wanted) for (const o of loose.get(n) || []) { const c = o.clone(); c.visible = true; out.push(c); }
    return out;
  }
  return { hide, copyOf, get hidden() { return hidden; }, groups: new Set([...users.keys(), ...loose.keys()]), stats: { meshesBefore: before, joined: joined.length } };
}
