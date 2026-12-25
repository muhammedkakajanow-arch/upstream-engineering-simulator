// Small things of the episode: the board with the tags and what lies on the desks of the platform, the
// things that can be taken, and the boat that leaves (ROADMAP D2, grey shapes).
import * as THREE from 'three';
import { createShape } from './shapes.js';

/** The board of the control room: 22 tags in four rows, each with a number and the colour of its mark. */
const MARK = { healthy: '#3f9b62', ill: '#c9a63a', suspected: '#c4622d', isolated: '#4a86a8', missing: '#7d6aa0' };
export function createBoard(crew) {
  const canvas = Object.assign(document.createElement('canvas'), { width: 512, height: 320 });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  function draw(marks = {}, more = false) {
    const g = canvas.getContext('2d');
    g.fillStyle = '#26333b';
    g.fillRect(0, 0, 512, 320);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '600 26px system-ui, Roboto, sans-serif';
    for (let i = 0; i < 24; i++) {
      const x = 16 + (i % 6) * 81, y = 16 + Math.floor(i / 6) * 74;
      g.fillStyle = i < crew.length || (more && i === 22) ? '#d9d4c4' : '#1b252b';
      g.fillRect(x, y, 71, 62);
      if (i >= crew.length) { if (more && i === 22) { g.fillStyle = '#1c2830'; g.fillText('23', x + 35, y + 26); } continue; }
      g.fillStyle = '#1c2830';
      g.fillText(String(i + 1), x + 35, y + 24);
      g.fillStyle = MARK[marks[crew[i].id]] || '#b4af9f';
      g.fillRect(x + 6, y + 46, 59, 10);
    }
    texture.needsUpdate = true;
  }
  draw();
  const mesh = new THREE.Mesh(createShape().sign([7.42, 8.55, -7.6], 1.7, 1.06, 'x+', [0, 0, 1, 1]).build(), new THREE.MeshStandardMaterial({ name: 'Outbreak_Board', map: texture, roughness: 0.7 }));
  mesh.name = 'outbreak_board';
  return { mesh, draw };
}

/** What lies around on the platform. */
export function createDeskThings(material) {
  const s = createShape();
  s.box([7.34, 7.98, -8.5], [7.41, 9.12, -6.7], 0x8d979b); // frame of the board
  s.box([11.72, 7.84, -6.6], [12.06, 7.9, -6.18], 0x3a4d68).box([11.74, 7.9, -6.58], [12.04, 7.91, -6.2], 0xe6e2d5); // log
  s.box([11.7, 7.84, -9.85], [12.05, 8.12, -9.4], 0x39444a).box([11.68, 7.95, -9.75], [11.7, 8.05, -9.55], 0x7be08f).box([11.62, 7.84, -9.36], [11.7, 7.9, -9.12], 0x1c2226); // radio
  s.box([7.5, 7.84, -10.65], [7.85, 7.87, -10.2], 0x2a353c).box([7.46, 7.87, -10.65], [7.5, 8.15, -10.2], 0x2a353c).box([7.5, 7.9, -10.61], [7.505, 8.12, -10.24], 0x3fd0ff).box([7.44, 7.8, -10.75], [7.95, 7.84, -10.1], 0x8a7458).box([7.44, 7.03, -10.72], [7.9, 7.8, -10.68], 0x39444a).box([7.44, 7.03, -10.17], [7.9, 7.8, -10.13], 0x39444a); // terminal: save
  s.box([14.2, 1.25, -7.62], [14.5, 1.65, -7.6], 0xe6e2d5); // paper on the board
  s.box([10.7, 1.0, -7.66], [11.3, 1.85, -7.58], 0x2f3d45); for (let i = 0; i < 4; i++) s.box([10.77 + i * 0.13, 1.25, -7.58], [10.85 + i * 0.13, 1.5, -7.53], [0xc9a63a, 0x4fd07a, 0x3fd0ff, 0xa83a2c][i]); // the four lines
  const m = new THREE.Mesh(s.build(), material);
  m.name = 'outbreak_desk_things';
  return m;
}

/** Things that can be taken: they are there until they are used up. */
export function createItems(material) {
  const make = (fill) => { const s = createShape(); fill(s); const m = new THREE.Mesh(s.build(), material); m.visible = false; return m; };
  const part = (s) => s.box([-0.18, 0, -0.12], [0.18, 0.1, 0.12], 0x2f6d53).box([-0.15, 0.1, -0.09], [-0.03, 0.13, 0.09], 0xd8c25a).box([0.03, 0.1, -0.09], [0.15, 0.13, 0.02], 0x20292e).box([0.18, 0.02, -0.1], [0.2, 0.08, 0.1], 0xd9dcd8);
  const battery = (s) => s.box([-0.09, 0, -0.05], [0.09, 0.11, 0.05], 0xc9a63a).box([-0.06, 0.11, -0.02], [-0.03, 0.13, 0.02], 0xd9dcd8).box([0.03, 0.11, -0.02], [0.06, 0.13, 0.02], 0xd9dcd8);
  const list = { part: make(part), 'drop:part': make(part), battery1: make(battery), battery2: make(battery), tag23: make((s) => s.box([-0.05, 0, -0.03], [0.05, 0.012, 0.03], 0xd9d4c4)) };
  const at = { part: [15.1, 8.012, 10.85], battery1: [26.35, 8.0, 0.5], battery2: [15.1, 8.0, -12.05], tag23: [25.135, 7.265, 11.48] };
  for (const [id, m] of Object.entries(list)) if (at[id]) m.position.set(...at[id]);
  list.part.rotation.y = 1.75;
  list.tag23.rotation.set(0.25, 0, 1.4); // it sticks out of a boot
  return {
    meshes: Object.values(list),
    update(s) {
      const q = s.zone === 'quarters';
      list.part.visible = q && !s.items.includes('part') && !s.dropped.part && !s.flags.dark;
      list.battery1.visible = q && !s.done.includes('s-battery1');
      list.battery2.visible = q && !s.done.includes('s-battery2');
      list.tag23.visible = q && s.notes.includes('bunks') && !s.items.includes('tag23');
      const d = s.dropped.part;
      list['drop:part'].visible = Boolean(d) && d.zone === s.zone;
      if (d) list['drop:part'].position.set(d.at[0], d.at[1] - 0.28, d.at[2]);
    },
  };
}

/** The boat that brought the player: a dark hull with a lamp that gets smaller. */
export function createBoat(material, level) {
  const s = createShape();
  s.box([-6, -0.4, -1.9], [5, 1.5, 1.9], 0x27333b, { foot: 0.4 }).box([5, 0.1, -1.2], [7.4, 1.6, 1.2], 0x27333b).box([-3, 1.5, -1.4], [1.4, 3.9, 1.4], 0xb7bcb6).box([1.4, 2.5, -1.2], [1.46, 3.5, 1.2], 0x101a22).box([-1, 3.9, -0.1], [-0.8, 5.6, 0.1], 0x8d979b);
  const g = new THREE.Group(), lamp = new THREE.Mesh(createShape().box([1.5, 4.0, -0.5], [1.8, 4.35, 0.5], 0xffffff).box([-1.05, 5.5, -0.16], [-0.75, 5.8, 0.16], 0xffffff).build(), new THREE.MeshBasicMaterial({ name: 'Outbreak_BoatLamp', color: 0xffe2b0 }));
  lamp.material.color.multiplyScalar(2);
  g.add(new THREE.Mesh(s.build(), material), lamp);
  g.visible = false;
  let t = -1;
  return {
    group: g, go() { t = 0; }, stop() { t = -1; g.visible = false; },
    update(dt, clock) {
      if (t < 0) return;
      t += dt;
      const run = t < 5 ? 0 : Math.min(9, (t - 5) * 0.45), way = t < 5 ? 0 : (t - 5) * run * 0.55, turn = Math.min(1, Math.max(0, (t - 4) / 14));
      g.visible = way < 420;
      if (!g.visible) t = -1;
      const yaw = Math.PI + turn * 0.9;
      g.position.set(-14 - way * Math.cos(turn * 0.45), level + Math.sin(clock * 1.1) * 0.25, -21 - way * Math.sin(turn * 0.45) * 1.15);
      g.rotation.set(Math.sin(clock * 0.9) * 0.05, yaw, Math.cos(clock * 1.1) * 0.03);
    },
  };
}

/**
 * A blanket over somebody in a bed: a sheet that falls over the points of the body.
 * points: [x, y, z, …] of the body; x: [foot, chest], z: [wall, edge], y: top of the mattress.
 */
export function createBlanket({ x: [x0, x1], z: [z0, z1], y, points }, material) {
  const nx = 44, nz = 30, over = 0.24, wide = z1 - z0 + over, g = new THREE.PlaneGeometry(1, 1, nx, nz), p = g.attributes.position, col = new Float32Array(p.count * 3), cloth = new THREE.Color(0x4d5b52), hem = new THREE.Color(0xb9b7a8);
  // the sheet hangs from the highest points like a tent
  const under = [];
  for (let k = 0; k < points.length; k += 3) if (points[k] > x0 - 0.1 && points[k] < x1 + 0.1 && points[k + 1] > y + 0.03) under.push([points[k], points[k + 1] - y, points[k + 2]]);
  let high = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    const x = x0 + ((x1 - x0) * (i % (nx + 1))) / nx, z = z0 + (wide * Math.floor(i / (nx + 1))) / nz;
    for (const q of under) { const d = Math.hypot(q[0] - x, q[2] - z); if (d < 0.32) high[i] = Math.max(high[i], q[1] + 0.024 - 1.1 * Math.max(0, d - 0.04)); }
  }
  for (let n = 0; n < 2; n++) high = high.map((h, i) => { const u = i % (nx + 1), v = Math.floor(i / (nx + 1)); return u && v && u < nx && v < nz ? Math.max(h * 0.96, (h * 2 + high[i - 1] + high[i + 1] + high[i - nx - 1] + high[i + nx + 1]) / 6) : h; });
  for (let i = 0; i < p.count; i++) {
    const u = (i % (nx + 1)) / nx, v = Math.floor(i / (nx + 1)) / nz, across = v * wide, hang = Math.max(0, across - (z1 - z0));
    const fold = 0.006 * Math.sin(u * 23 + v * 9) * Math.sin(v * 13 + u * 5) + 0.006 * Math.sin((u * 2 + v * 3.4) * 9);
    p.setXYZ(i, x0 + (x1 - x0) * u + (u > 0.9 ? 0.018 * Math.sin(v * 11) : 0), y + 0.014 + Math.max(0, fold) + high[i] - hang, z0 + Math.min(across, z1 - z0 + 0.012) + (hang > 0 ? 0.012 + 0.018 * Math.sin(u * 31) * (hang / over) : 0));
    (u > 0.93 ? hem : cloth).toArray(col, i * 3);
    const shade = Math.max(0.5, Math.min(1.1, 0.72 + 1.2 * high[i] + fold * 9)) * (Math.floor(u * 20) % 10 === 8 ? 1.5 : 1);
    for (let j = 0; j < 3; j++) col[i * 3 + j] *= shade;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, material);
  mesh.name = 'outbreak_blanket';
  return mesh;
}
