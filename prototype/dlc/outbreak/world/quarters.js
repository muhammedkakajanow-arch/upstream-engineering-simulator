// The floor of the quarters as grey shapes (ROADMAP D2), drawn from the same plan that makes the walking
// grid (content/incident/rooms.js). Everything counts from the middle of the platform.
import * as THREE from 'three';
import { createLabels, createShape } from './shapes.js';
import { doorWidth } from '../engine/floor.js';

const DOOR = 2.1, T = 0.06; // height of an opening, half a wall
const C = { wall: 0xb9beb6, dado: 0x5f7a82, frame: 0x8f979a, floor: 0x55605f, ceiling: 0x9ba09c, steel: 0x8c969b, dark: 0x39444a, wood: 0x8a7458, cloth: 0x6d7f8a, white: 0xcfd2cc, red: 0xa83a2c, yellow: 0xc9a63a };
const FLOORS = { corridor: 0x4c5a60, lobby: 0x4c5a60, mess: 0x70685a, medical: 0x8b9593, drying: 0x5b6468, store: 0x5a5a55 };

/** Every wall as pieces between its openings: [axis, at, from, to, y from, y to]. */
export function wallPieces(plan, doors) {
  const { floor } = plan, top = floor.y + floor.height, E = T - 0.01, out = []; // an end stays inside the wall it meets
  for (const [axis, at, a, b] of plan.walls) {
    const holes = doors.filter((d) => d.side === axis && Math.abs((axis === 'x' ? d.at[1] : d.at[0]) - at) < 0.1 && (axis === 'x' ? d.at[0] : d.at[1]) > a && (axis === 'x' ? d.at[0] : d.at[1]) < b)
      .map((d) => [(axis === 'x' ? d.at[0] : d.at[1]) - doorWidth(d) / 2, (axis === 'x' ? d.at[0] : d.at[1]) + doorWidth(d) / 2]).sort((p, q) => p[0] - q[0]);
    let from = a - E;
    for (const [h0, h1] of holes) { out.push([axis, at, from, h0, floor.y, top], [axis, at, h0, h1, floor.y + DOOR, top]); from = h1; }
    out.push([axis, at, from, b + E, floor.y, top]);
  }
  return out;
}

const FURNITURE = {
  table: (s, [x0, x1], [z0, z1], y0, y1) => { s.box([x0, y1 - 0.05, z0], [x1, y1, z1], C.wood).box([x0 + 0.05, y0, z0 + 0.05], [x1 - 0.05, y1 - 0.05, z0 + 0.12], C.dark).box([x0 + 0.05, y0, z1 - 0.12], [x1 - 0.05, y1 - 0.05, z1 - 0.05], C.dark); for (const k of [0.25, 0.7]) s.box([x0 + 0.12, y1, z0 + (z1 - z0) * k], [x0 + 0.34, y1 + 0.02, z0 + (z1 - z0) * k + 0.22], C.white); },
  desk: (s, [x0, x1], [z0, z1], y0, y1) => s.box([x0, y1 - 0.05, z0], [x1, y1, z1], C.wood).box([x0 + 0.05, y0, z0], [x1, y1 - 0.05, z0 + 0.45], C.steel, { foot: 0.3 }).box([x1 - 0.3, y1, z0 + 0.6], [x1 - 0.25, y1 + 0.38, z0 + 1.15], C.dark),
  counter: (s, [x0, x1], [z0, z1], y0, y1) => s.box([x0, y0, z0], [x1, y1 - 0.05, z1], C.steel, { foot: 0.35 }).box([x0 - 0.03, y1 - 0.05, z0 - 0.03], [x1 + 0.03, y1, z1 + 0.03], C.white),
  stove: (s, [x0, x1], [z0, z1], y0, y1) => { s.box([x0, y0, z0], [x1, y1, z1], C.steel, { foot: 0.35 }); for (const k of [0.15, 0.55]) s.box([x0 + 0.12, y1, z0 + (z1 - z0) * k], [x1 - 0.15, y1 + 0.02, z0 + (z1 - z0) * (k + 0.3)], C.dark); },
  hood: (s, [x0, x1], [z0, z1], y0, y1) => s.box([x0, y0, z0], [x1, y1, z1], C.white, { foot: 0.2 }).box([x0, y1, (z0 + z1) / 2 - 0.2], [x0 + 0.35, y1 + 0.4, (z0 + z1) / 2 + 0.2], C.steel),
  shelf: (s, [x0, x1], [z0, z1], y0, y1) => {
    const n = y1 - y0 > 1.5 ? 4 : 2, wide = x1 - x0 > z1 - z0, tint = [0x7b6a4c, 0x4f6a5a, 0x6a6f78, 0x82584a];
    for (let i = 0; i <= n; i++) s.box([x0, y0 + ((y1 - y0 - 0.04) * i) / n, z0], [x1, y0 + ((y1 - y0 - 0.04) * i) / n + 0.04, z1], C.steel);
    for (const [px, pz] of [[x0, z0], [x1 - 0.04, z0], [x0, z1 - 0.04], [x1 - 0.04, z1 - 0.04]]) s.box([px, y0, pz], [px + 0.04, y1, pz + 0.04], C.dark);
    const len = wide ? x1 - x0 : z1 - z0;
    for (let i = 0; i < n; i++) for (let k = 0; k * 0.62 < len - 0.5; k++) {
      if ((i * 5 + k * 3) % 4 === 0 || (Math.abs(z0 + 0.1 + k * 0.62 + 0.2 - 10.6) < 0.45 && !wide && i === 2)) continue; // the module lies on a free place
      const h = 0.18 + ((i + k) % 3) * 0.07, a = 0.1 + k * 0.62, y = y0 + ((y1 - y0 - 0.04) * i) / n + 0.04;
      s.box(wide ? [x0 + a, y, z0 + 0.06] : [x0 + 0.06, y, z0 + a], wide ? [x0 + a + 0.42, y + h, z1 - 0.06] : [x1 - 0.06, y + h, z0 + a + 0.42], tint[(i + k) % 4]);
    }
  },
  locker: (s, [x0, x1], [z0, z1], y0, y1) => { s.box([x0, y0, z0], [x1, y1, z1], C.dado, { foot: 0.3 }); for (let x = x0; x < x1 - 0.1; x += 0.5) s.box([x + 0.03, y0 + 0.1, z1], [x + 0.47, y1 - 0.05, z1 + 0.015], 0x6f8a92).box([x + 0.4, y0 + 0.95, z1 + 0.015], [x + 0.43, y0 + 1.1, z1 + 0.04], C.white).box([x + 0.12, y1 - 0.35, z1 + 0.015], [x + 0.38, y1 - 0.2, z1 + 0.02], C.dark); },
  dryer: (s, [x0, x1], [z0, z1], y0, y1) => s.box([x0, y0, z0], [x1, y1, z1], C.white, { foot: 0.25 }).box([x1, y0 + 0.35, z0 + 0.25], [x1 + 0.02, y0 + 0.95, z1 - 0.25], C.dark).box([x1, y1 - 0.25, z0 + 0.15], [x1 + 0.03, y1 - 0.12, z0 + 0.45], C.yellow),
  coats: (s, [x0, x1], [z0, z1], y0, y1) => { s.box([x0, y1, z1 - 0.1], [x1, y1 + 0.06, z1], C.steel); [C.red, C.yellow, 0x9c5a24, C.dado].forEach((c, i) => { const a = x0 + 0.05 + i * 0.5; s.box([a, y0 + (i % 2) * 0.15, z0 + 0.05], [a + 0.4, y1, z1], c, { foot: 0.35 }); }); },
  bunk: (s, [x0, x1], [z0, z1], y0, y1) => s.box([x0, y1 - 0.2, z0], [x1, y1 - 0.12, z1], C.dark).box([x0 + 0.03, y1 - 0.12, z0 + 0.03], [x1 - 0.03, y1, z1 - 0.03], C.cloth).box([x1 - 0.42, y1, z0 + 0.12], [x1 - 0.08, y1 + 0.09, z1 - 0.12], C.white).box([x0, y0, z0], [x0 + 0.05, y1 - 0.2, z1], C.dark).box([x1 - 0.05, y0, z0], [x1, y1 + 0.35, z1], C.dark),
  sleeper: (s, [x0, x1], [z0, z1], y0, y1) => s.box([x0, y0, z0], [x1 - 0.4, y1 - 0.06, z1], 0x53616a, { foot: 0.3 }).box([x1 - 0.34, y0 + 0.08, z0 + 0.18], [x1 - 0.1, y1 + 0.03, z1 - 0.18], 0xa9826a),
  blanket: (s, [x0, x1], [z0, z1], y0, y1) => s.box([x0, y0, z0], [x1 - 0.4, y1, z1], 0x7a4b3e, { foot: 0.2 }),
  wardrobe: (s, [x0, x1], [z0, z1], y0, y1) => s.box([x0, y0, z0], [x1, y1, z1], C.wood, { foot: 0.3 }).box([x0 - 0.015, y0 + 0.08, z0 + 0.03], [x0, y1 - 0.05, (z0 + z1) / 2 - 0.01], 0x9b8364).box([x0 - 0.015, y0 + 0.08, (z0 + z1) / 2 + 0.01], [x0, y1 - 0.05, z1 - 0.03], 0x9b8364),
  boots: (s, [x0], [z0], y0) => { for (const [x, z] of [[x0, z0], [x0 + 0.13, z0], [x0 + 0.42, z0 + 0.1], [x0 + 0.55, z0 + 0.1]]) s.box([x, y0, z], [x + 0.1, y0 + 0.09, z + 0.27], 0x2c2620).box([x, y0 + 0.09, z + (x > x0 + 0.3 ? 0.15 : 0)], [x + 0.1, y0 + 0.27, z + (x > x0 + 0.3 ? 0.27 : 0.12)], 0x2c2620); },
  cabinet: (s, [x0, x1], [z0, z1], y0, y1) => s.box([x0, y0, z0], [x1, y1, z1], C.steel, { foot: 0.3 }).box([x0 + 0.05, y0 + 0.1, z1], [(x0 + x1) / 2 - 0.01, y1 - 0.05, z1 + 0.015], 0xa7b0b3).box([(x0 + x1) / 2 + 0.01, y0 + 0.1, z1], [x1 - 0.05, y1 - 0.05, z1 + 0.015], 0xa7b0b3).box([x0 + 0.62, y0 + 1.2, z1 + 0.015], [x0 + 0.72, y0 + 1.24, z1 + 0.03], 0x4fd07a),
  bench: (s, [x0, x1], [z0, z1], y0, y1) => s.box([x0, y1 - 0.07, z0], [x1, y1, z1], C.wood).box([x0 + 0.1, y0, z0 + 0.05], [x0 + 0.16, y1 - 0.07, z1 - 0.05], C.dark).box([x1 - 0.16, y0, z0 + 0.05], [x1 - 0.1, y1 - 0.07, z1 - 0.05], C.dark),
};

const STRIPS = {
  hall: [[20.7, -10.6], [20.7, -6.4], [20.7, -2.2], [20.7, 2.2], [20.7, 6.4], [20.7, 10.6], [16.6, 0]],
  rooms: [[17.1, -9.4], [17.1, -3.7], [17.1, 3.2], [17.1, 6.8], [17.1, 10.5], [24.3, -9.6], [24.3, -3.3], [24.3, 2.9], [24.3, 9.3]],
  // small lamps with their own supply: at the way out, the fire door and the comms cabinet
  emergency: [[15.1, 0.9], [20.7, 12.2], [20.2, -11.9]],
};

export function createQuarters({ plan, doors, spaces, material }) {
  const s = createShape(), { floor } = plan, y0 = floor.y, y1 = floor.y + floor.height;
  s.box([floor.x[0], y1, floor.z[0]], [floor.x[1], y1 + 0.05, floor.z[1]], C.ceiling);
  for (const p of spaces) s.box([p.x[0] - 0.12, y0 - 0.05, p.z[0] - 0.12], [p.x[1] + 0.12, y0, p.z[1] + 0.12], FLOORS[p.id] || 0x67645c);
  for (const [axis, at, a, b, lo, hi] of wallPieces(plan, doors)) {
    const put = (t, l, h, color, foot) => (axis === 'x' ? s.box([a, l, at - t], [b, h, at + t], color, { foot }) : s.box([at - t, l, a], [at + t, h, b], color, { foot }));
    put(T, lo, hi, C.wall, 0);
    if (lo < y0 + 1 && b - a > 0.05) { put(T + 0.012, lo, y0 + 1.0, C.dado, 0.35); put(T + 0.02, y0, y0 + 0.1, C.dark, 0); }
  }
  for (const d of doors) { // frames
    const w = doorWidth(d) / 2, f = (u0, u1, l, h) => (d.side === 'x' ? s.box([d.at[0] + u0, l, d.at[1] - 0.085], [d.at[0] + u1, h, d.at[1] + 0.085], C.frame) : s.box([d.at[0] - 0.085, l, d.at[1] + u0], [d.at[0] + 0.085, h, d.at[1] + u1], C.frame));
    f(-w - 0.06, -w + 0.02, y0, y0 + DOOR + 0.05); f(w - 0.02, w + 0.06, y0, y0 + DOOR + 0.05); f(-w, w, y0 + DOOR - 0.02, y0 + DOOR + 0.05);
  }
  // the two ways out: doors that belong to the platform, drawn on the wall
  s.box([floor.x[0] + 0.06, y0, -0.62], [floor.x[0] + 0.12, y0 + 2.1, 0.62], 0x6e7d86, { foot: 0.25 }).box([floor.x[0] + 0.12, y0 + 1.0, 0.36], [floor.x[0] + 0.19, y0 + 1.05, 0.52], C.white);
  s.box([20.08, y0, floor.z[1] - 0.12], [21.32, y0 + 2.1, floor.z[1] - 0.06], C.red, { foot: 0.25 }).box([20.2, y0 + 1.0, floor.z[1] - 0.17], [21.2, y0 + 1.06, floor.z[1] - 0.12], C.white);
  // handrails and pipes make the corridor long
  for (const x of [19.72, 21.68]) for (const [a, b] of [[-12.2, -11.7], [-10.2, -7.95], [-6.6, -5.3], [-3.0, -1.5], [1.5, 1.95], [3.3, 5.9], [7.3, 8.2], [9.6, 9.95], [11.3, 12.4]]) if (!doors.some((d) => d.side === 'z' && Math.abs(d.at[0] - x) < 0.3 && d.at[1] > a - 0.6 && d.at[1] < b + 0.6)) s.box([x - 0.025, y0 + 0.92, a], [x + 0.025, y0 + 0.97, b], C.white);
  s.box([19.75, y1 - 0.16, -12.6], [19.87, y1 - 0.06, 12.6], C.steel).box([21.5, y1 - 0.14, -12.6], [21.58, y1 - 0.06, 12.6], C.red);
  s.box([19.68, y0 + 0.35, -5.55], [19.82, y0 + 0.85, -5.41], C.red);
  for (const b of plan.boxes) { const make = FURNITURE[b.kind]; if (make) make(s, b.x, b.z, y0 + b.y, y0 + b.y + b.h); }
  const group = new THREE.Group();
  group.name = 'outbreak_quarters';
  const shell = new THREE.Mesh(s.build(), material);
  shell.name = 'outbreak_rooms';
  group.add(shell);

  const strip = (list, color, emergency) => {
    const g = createShape();
    for (const [x, z] of list) if (emergency) g.box([x - 0.12, y1 - 0.12, z - 0.07], [x + 0.12, y1 - 0.02, z + 0.07], 0xffffff); else g.box([x - 0.09, y1 - 0.05, z - 0.7], [x + 0.09, y1 - 0.01, z + 0.7], 0xffffff);
    const m = new THREE.Mesh(g.build(), new THREE.MeshBasicMaterial({ name: 'Outbreak_Lamp', color }));
    group.add(m);
    return m.material;
  };
  const glow = { hall: strip(STRIPS.hall, 0xffffff), rooms: strip(STRIPS.rooms, 0xffffff), emergency: strip(STRIPS.emergency, 0xffb060, true) };

  // signs: next to the doors, over the ways out, on the cabinet
  const named = [...new Set(doors.flatMap((d) => d.rooms).filter((r) => r !== 'corridor' && r !== 'lobby'))];
  const texts = (words) => [...named.map((r) => ({ text: words.place(r) })), { text: words.sign('cabinet'), back: '#20303a', ink: '#e8e6df' }, { text: words.sign('exit'), back: '#0f6b3c', ink: '#eafff2' }, { text: words.sign('fire'), back: '#0f6b3c', ink: '#eafff2' }, { text: words.sign('left'), back: '#20303a', ink: '#e8e6df' }, { text: words.sign('right'), back: '#20303a', ink: '#e8e6df' }];
  let labels = null, flat = null, lit = null;
  function sign(words) {
    if (labels) { labels.draw(texts(words)); return; }
    labels = createLabels(texts(words));
    const a = createShape(), b = createShape();
    for (const d of doors) {
      const r = d.rooms.find((x) => named.includes(x));
      if (d.id === 'd-wash') continue;
      if (d.side === 'z') a.sign([d.at[0] + (d.at[0] < 20.7 ? 0.085 : -0.085), y0 + 1.62, d.at[1] + 1.12], 1.0, 0.125, d.at[0] < 20.7 ? 'x+' : 'x-', labels.rect(named.indexOf(r)));
      else a.sign([d.at[0] + 1.12, y0 + 1.62, d.at[1] - 0.085], 1.0, 0.125, 'z-', labels.rect(named.indexOf(r)));
    }
    a.sign([20.7, y0 + 1.72, -12.27], 0.8, 0.1, 'z+', labels.rect(named.length));
    a.sign([21.715, y0 + 1.72, 0], 2.2, 0.275, 'x-', labels.rect(named.length + 3)).sign([21.715, y0 + 1.42, 0], 2.2, 0.275, 'x-', labels.rect(named.length + 4));
    b.sign([floor.x[0] + 0.075, y0 + 2.26, 0], 0.9, 0.115, 'x+', labels.rect(named.length + 1));
    b.sign([20.7, y0 + 2.26, floor.z[1] - 0.075], 1.0, 0.125, 'z-', labels.rect(named.length + 2));
    flat = new THREE.Mesh(a.build(), new THREE.MeshStandardMaterial({ name: 'Outbreak_Sign', map: labels.texture, roughness: 0.6 }));
    lit = new THREE.Mesh(b.build(), new THREE.MeshBasicMaterial({ name: 'Outbreak_Exit', map: labels.texture, color: 0xb0b0b0 }));
    group.add(flat, lit);
  }
  const lampAt = ([x, z], gain) => ({ pos: [x, y1 - 0.15, z], level: 'high', gain });
  return {
    group, sign, get signMaterial() { return flat.material; },
    /** mode: 'all' lights, 'hall' only the corridor and the lobby, 'none': only the small lamps. Returns the lamps that shine. */
    light(mode) {
      glow.hall.color.setScalar(mode === 'none' ? 0.02 : 1.6);
      glow.rooms.color.setScalar(mode === 'all' ? 1.6 : 0.02);
      glow.emergency.color.set(0xffb060).multiplyScalar(1.4);
      return [...STRIPS.emergency.map((p) => lampAt(p, 0.13)), ...(mode === 'none' ? [] : STRIPS.hall.map((p) => lampAt(p, 0.62))), ...(mode === 'all' ? STRIPS.rooms.map((p) => lampAt(p, 0.62)) : [])];
    },
  };
}
