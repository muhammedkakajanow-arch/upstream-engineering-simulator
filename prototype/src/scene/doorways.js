// The doors of a place in the scene (ROADMAP 1h.5): frame, leaf, handle and closer, drawn in code because every
// opening has its own size; how they move is worked out by ../nav/doors.js. A leaf is something solid for whoever
// walks there. ILLUSTRATIVE (Class C): no make, no fire rating, no lock.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { HANDLE, inRoom, inTheWay, leafBody, openDoor, stepDoor } from '../nav/doors.js';
import { PERSON, overlap } from '../nav/bodies.js';

const T = 0.024, NEAR = 16, SEEN = 120; // half the thickness; so far away small parts and the leaf are drawn, m
/** Paint of the leaf and of the frame, does it have a window (from, to, low, high as shares of the leaf), a sign of danger. */
const LOOKS = {
  cabin: { leaf: 0x2f5f8f, frame: 0x59646b, window: [0.2, 0.8, 0.5, 0.88] },
  crew: { leaf: 0x7f8a90, frame: 0x59646b, window: [0.32, 0.68, 0.62, 0.86] },
  switch: { leaf: 0x2f5f8f, frame: 0x4c565c, window: [0.62, 0.8, 0.62, 0.84], danger: true },
  control: { leaf: 0x2c7a80, frame: 0x4c565c, window: [0.24, 0.76, 0.54, 0.87] },
};
const STEEL = 0xb9bfc2, DARK = 0x23272a, RUBBER = 0x17191a;

const tint = (g, hex) => {
  const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  g.deleteAttribute('uv');
  return g.index ? g.toNonIndexed() : g;
};
const box = (x0, x1, y0, y1, z0, z1, hex) => tint(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), hex);
const rod = (axis, x, y, z, r, l, hex, n = 12) => {
  const g = new THREE.CylinderGeometry(r, r, l, n);
  if (axis === 'x') g.rotateZ(Math.PI / 2); else if (axis === 'z') g.rotateX(Math.PI / 2);
  return tint(g.translate(x, y, z), hex);
};
/** A sheet with pressed edges: the light finds an edge all around it. */
function sheet(x0, x1, y0, y1, z, side, hex, depth = 0.006, slope = 0.012) {
  const s = new THREE.Shape([[x0 + slope, y0 + slope], [x1 - slope, y0 + slope], [x1 - slope, y1 - slope], [x0 + slope, y1 - slope]].map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.0005, bevelEnabled: true, bevelSegments: 1, bevelSize: slope, bevelThickness: depth });
  if (side < 0) g.rotateY(Math.PI).translate(x0 + x1, 0, 0);
  return tint(g.translate(0, 0, z), hex);
}
const join = (parts) => mergeGeometries(parts, false);

/** The leaf in its own frame: x from the hinge to the latch, y up; both sides look alike. */
function leafParts(w, h, look) {
  const { leaf: c, window: v, danger } = LOOKS[look], paint = [], metal = [], y0 = 0.012, y1 = h - 0.012, x0 = 0.006, x1 = w - 0.006;
  const [a, b, lo, hi] = v ? [w * v[0], w * v[1], h * v[2], h * v[3]] : [w, w, h, h];
  if (v) paint.push(box(x0, x1, y0, lo, -T, T, c), box(x0, x1, hi, y1, -T, T, c), box(x0, a, lo, hi, -T, T, c), box(b, x1, lo, hi, -T, T, c)); else paint.push(box(x0, x1, y0, y1, -T, T, c));
  for (const k of [-1, 1]) {
    const z = k * T;
    paint.push(sheet(0.1, w - 0.16, 0.36, Math.min(lo - 0.09, h * 0.46), z, k, c));
    if (v) { // rim around the pane
      const r = 0.032, zz = [Math.min(z, z + k * 0.009), Math.max(z, z + k * 0.009)];
      for (const [p, q, s, t] of [[a - r, b + r, lo - r, lo], [a - r, b + r, hi, hi + r], [a - r, a, lo, hi], [b, b + r, lo, hi]]) paint.push(box(p, q, s, t, ...zz, DARK));
    }
    metal.push(sheet(0.03, w - 0.03, 0.03, 0.27, z, k, STEEL, 0.002, 0.004)); // kick plate
    metal.push(sheet(w - HANDLE.edge - 0.03, w - HANDLE.edge + 0.03, HANDLE.y - 0.13, HANDLE.y + 0.07, z, k, STEEL, 0.004, 0.006)); // plate of the handle
    metal.push(rod('z', w - HANDLE.edge, HANDLE.y - 0.08, z + k * 0.006, 0.013, 0.012, DARK));
    if (danger) { // a triangle with a flash, on both sides
      const m = w * 0.3, y = h * 0.72, s = 0.12, tri = (r) => new THREE.Shape([0, 1, 2].map((i) => new THREE.Vector2(Math.sin((i * 2 * Math.PI) / 3) * r, Math.cos((i * 2 * Math.PI) / 3) * r)));
      const flash = new THREE.Shape([[0.02, 0.055], [-0.03, -0.005], [-0.003, -0.002], [-0.016, -0.05], [0.032, 0.015], [0.004, 0.012]].map(([x, q]) => new THREE.Vector2(x, q - 0.012)));
      for (const [shape, hex, d] of [[tri(s), DARK, 0.002], [tri(s * 0.82), 0xf2b90f, 0.003], [flash, DARK, 0.004]]) { const g = new THREE.ShapeGeometry(shape); if (k < 0) g.rotateY(Math.PI); paint.push(tint(g.translate(m, y, z + k * d), hex)); }
    }
  }
  paint.push(box(x1, x1 + 0.005, y0, y1, -T * 0.7, T * 0.7, RUBBER), box(x0, x1, y1, y1 + 0.006, -T * 0.7, T * 0.7, RUBBER)); // seal
  for (const y of [0.24, h / 2, h - 0.24]) metal.push(rod('y', -0.004, y, 0, 0.014, 0.12, STEEL, 10)); // hinges
  return { paint: join(paint), metal: join(metal), pane: v ? new THREE.BoxGeometry(b - a, hi - lo, 0.008).translate((a + b) / 2, (lo + hi) / 2, 0) : null };
}
/** Both levers of the handle, about their spindle. */
function handleParts() {
  const parts = [];
  for (const k of [-1, 1]) {
    const z = k * (T + HANDLE.out);
    parts.push(rod('z', 0, 0, k * (T + HANDLE.out / 2), 0.011, HANDLE.out, STEEL, 10), tint(new THREE.CapsuleGeometry(0.0115, 0.105, 4, 10).rotateZ(Math.PI / 2).translate(-0.056, 0, z), STEEL));
  }
  return join(parts);
}
/** Frame in the opening of the wall, with its sill; o: the direction of z that is outside. */
function frameParts(d, o) {
  const c = LOOKS[d.look].frame, f = d.frame, w = d.leaf, h = d.height, z = (a, b) => [Math.min(a * o, b * o), Math.max(a * o, b * o)], wall = d.wall || (d.look === 'cabin' || d.look === 'crew' ? 0.1 : 0.16);
  const parts = [], top = h - 0.045;
  for (const [x0, x1] of [[-f, -0.008], [w + 0.008, w + f]]) parts.push(box(x0, x1, 0, h, ...z(0.02, -wall), c));
  parts.push(box(-f, w + f, top, h, ...z(0.02, -wall), c));
  for (const [x0, x1] of [[-0.008, 0.02], [w - 0.02, w + 0.008]]) parts.push(box(x0, x1, 0, top, ...z(-0.032, -wall), c)); // the leaf stops here
  parts.push(box(-0.008, w + 0.008, top - 0.028, top, ...z(-0.032, -wall), c));
  for (const [x0, x1] of [[-f - 0.045, -f + 0.004], [w + f - 0.004, w + f + 0.045]]) parts.push(box(x0, x1, 0, h + 0.045, ...z(0.028, 0), c)); // flange on the wall
  parts.push(box(-f - 0.045, w + f + 0.045, h - 0.004, h + 0.045, ...z(0.028, 0), c));
  return parts.concat(box(-0.008, w + 0.008, 0, d.sill, ...z(0.03, -wall), STEEL));
}

/**
 * list: doorsOf() of ../nav/doors.js; at: where the group that holds them stands in the world.
 * update() moves them; ../app/doorHand.js opens them.
 */
export function createDoorways({ list, parent, at = [0, 0, 0], shadows = true }) {
  const group = new THREE.Group();
  group.name = 'doorways';
  parent.add(group);
  const paint = new THREE.MeshStandardMaterial({ name: 'Door_Paint', vertexColors: true, roughness: 0.46, metalness: 0.08 });
  const metal = new THREE.MeshStandardMaterial({ name: 'Door_Metal', vertexColors: true, roughness: 0.3, metalness: 0.9 });
  const glass = new THREE.MeshStandardMaterial({ name: 'Door_Glass', color: 0x9fb4b8, roughness: 0.06, metalness: 0, transparent: true, opacity: 0.24, depthWrite: false });
  const frames = [], views = [], mesh = (g, m, cast = false) => { const o = new THREE.Mesh(g, m); o.castShadow = cast && shadows; o.receiveShadow = shadows; return o; };
  const handle = handleParts(), bar = box(0, 1, -0.007, 0.007, -0.012, 0.012, STEEL);
  for (const d of list) {
    const o = -d.sign, base = new THREE.Group(), swing = new THREE.Group(), close = new THREE.Group(), leafH = d.height - 0.045 - d.sill, g = leafParts(d.leaf, leafH, d.look);
    base.position.set(d.hinge[0] - at[0], d.hinge[1] - at[1], d.hinge[2] - at[2]);
    base.rotation.y = Math.atan2(-d.along[1], d.along[0]);
    swing.position.y = d.sill;
    base.updateMatrix();
    for (const p of frameParts(d, o)) frames.push(p.applyMatrix4(base.matrix));
    const lever = mesh(handle, metal);
    lever.position.set(d.leaf - HANDLE.edge, HANDLE.y - d.sill, 0);
    swing.add(mesh(g.paint, paint, true), close);
    close.add(mesh(g.metal, metal), lever);
    if (g.pane) swing.add(mesh(g.pane, glass));
    // closer: a box on the inner side of the leaf and two links to the frame
    const inside = -o, pin = [0.2, leafH - 0.06, inside * (T + 0.028)], hook = [0.36, d.height - 0.075, inside * 0.12];
    close.add(mesh(join([box(0.07, 0.33, leafH - 0.095, leafH - 0.03, Math.min(inside * T, inside * (T + 0.05)), Math.max(inside * T, inside * (T + 0.05)), 0x8d9498), rod('y', pin[0], pin[1], pin[2], 0.013, 0.09, DARK)]), metal));
    const links = [mesh(bar, metal), mesh(bar, metal)];
    base.add(swing, ...links);
    group.add(base);
    views.push({ d, base, swing, close, lever, links, pin, hook, angle: null });
  }
  const frame = mesh(join(frames), paint, true);
  group.add(frame);

  /** Two links of the closer between the leaf and the frame, seen from above. */
  function link(q, turned) {
    const c = Math.cos(turned), s = Math.sin(turned), p = [q.pin[0] * c + q.pin[2] * s, 0, -q.pin[0] * s + q.pin[2] * c], y = q.d.sill + q.pin[1] + 0.045, L = 0.27;
    const dx = q.hook[0] - p[0], dz = q.hook[2] - p[2], l = Math.min(2 * L - 0.004, Math.hypot(dx, dz)), up = Math.sqrt(L * L - (l * l) / 4), n = Math.hypot(dx, dz) || 1, side = Math.sign(q.hook[2]) || 1;
    const k = [p[0] + dx / 2 + (Math.abs(dz) / n) * up * 0.98, 0, p[2] + dz / 2 + side * (Math.abs(dx) / n) * up * 0.98];
    for (const [o, a, b, dy] of [[q.links[0], p, k, 0], [q.links[1], q.hook, k, 0.012]]) { o.position.set(a[0], y + dy, a[2]); o.rotation.y = Math.atan2(-(b[2] - a[2]), b[0] - a[0]); o.scale.x = Math.hypot(b[0] - a[0], b[2] - a[2]); }
  }
  const events = [];
  let known = null;
  return {
    group, list,
    /** What stands where it cannot be drawn better: the open leaves in the model of the platform. */
    replace(objects) { for (const o of objects) o.visible = false; },
    /** The handle of a door is pressed down, 0..1. */
    press(door, k) { const q = views.find((v) => v.d === door); if (q) q.lever.rotation.z = 0.62 * k; },
    open: (door) => openDoor(door),
    /** bodies: ../nav/bodies.js of the place; walker: the player on foot or null; eye: camera in the world. */
    update(dt, { bodies = null, walker = null, eye = null }) {
      for (const q of views) {
        const { d } = q;
        if (d.phase !== 'shut') {
          const people = [];
          if (bodies) for (const b of bodies) if (b.kind === 'person' && b.id !== 'player' && Math.abs(b.y - d.hinge[1]) < 1.5 && Math.hypot(b.x - d.hinge[0], b.z - d.hinge[2]) < 3) people.push(b);
          const feet = walker && !walker.ride && Math.abs(walker.y - d.hinge[1]) < 1.5 ? walker : null;
          // it waits for the people; the player is moved aside gently, but not run over
          const free = (angle) => { const leaf = leafBody(d, angle); if (people.some((p) => overlap(leaf, p.x, p.z, p.r))) return false; const hit = feet && overlap(leaf, feet.x, feet.z, PERSON.r); return !hit || hit[2] < 0.05; };
          const busy = Boolean(feet && inTheWay(d, feet.x, feet.y, feet.z)) || people.some((p) => inTheWay(d, p.x, p.y, p.z));
          const e = stepDoor(d, dt, { free, busy });
          if (e) events.push({ what: e, at: d.hinge });
        }
        if (bodies && (q.angle !== d.angle || known !== bodies)) bodies.put('door-' + d.id, leafBody(d));
        if (q.angle !== d.angle) { q.angle = d.angle; q.swing.rotation.y = d.sign * d.angle; link(q, d.sign * d.angle); }
        if (eye) {
          const far = Math.hypot(eye.x - d.hinge[0], eye.y - d.hinge[1], eye.z - d.hinge[2]);
          q.base.visible = far < SEEN;
          q.close.visible = q.links[0].visible = q.links[1].visible = far < NEAR;
        }
      }
      if (bodies) known = bodies;
    },
    /** What was to be heard since the last question: [{ what: 'open' | 'latch', at }]. */
    heard: () => events.splice(0),
    /** 0..1: how much a shut door keeps the noise from somebody at this place. */
    quiet(x, y, z) { const d = list.find((q) => inRoom(q, x, y, z)); return d ? 1 - Math.min(1, d.angle / 0.5) : 0; },
  };
}
