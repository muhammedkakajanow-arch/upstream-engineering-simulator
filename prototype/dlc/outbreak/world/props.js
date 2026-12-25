// Small things of the episode: the board with the tags, the things that can be taken, a cloud of powder, a blanket.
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
  const mesh = new THREE.Mesh(createShape().sign([7.03, 8.55, -7.6], 1.7, 1.06, 'x+', [0, 0, 1, 1]).build(), new THREE.MeshStandardMaterial({ name: 'Outbreak_Board', map: texture, roughness: 0.7 }));
  mesh.name = 'outbreak_board';
  return { mesh, draw };
}

/** A cloud of powder: a few soft sheets that turn to the eye, grow and thin out. Seen in the light of the torch only. */
function createDust(n = 12, life = 5) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,.6)'); r.addColorStop(0.5, 'rgba(255,255,255,.24)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ name: 'Outbreak_Dust', map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }), n);
  mesh.name = 'outbreak_dust';
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = 2;
  const at = new THREE.Vector3(), size = new THREE.Vector3(), turn = new THREE.Quaternion(), m = new THREE.Matrix4(), axis = new THREE.Vector3(0, 0, 1);
  let t = life, from = [0, 0, 0], way = [0, 0];
  return {
    mesh,
    cloud(a, b) { t = 0; from = [a[0], a[1] + 1.2, a[2]]; way = [b[0] - a[0], b[1] - a[2]]; mesh.visible = true; },
    drift(dt, camera, light) {
      if (t >= life) return;
      t += dt;
      mesh.visible = t < life;
      const go = 1 - Math.exp(-t * 3.2), thin = Math.min(1, t * 5) * Math.max(0, 1 - t / life);
      for (let i = 0; i < n; i++) {
        const k = (0.25 + 0.75 * ((i * 7) % n) / n) * go, a = i * 2.4, wide = (0.3 + 0.95 * k) * (0.8 + 0.4 * ((i * 5) % n) / n) * (1 + 0.1 * t);
        at.set(from[0] + way[0] * k + Math.cos(a) * 0.34 * k, from[1] + Math.sin(a * 1.7) * 0.42 * k - 0.05 * t, from[2] + way[1] * k + Math.sin(a) * 0.34 * k);
        turn.setFromAxisAngle(axis, a + t * 0.12).premultiply(camera.quaternion);
        mesh.setMatrixAt(i, m.compose(at, turn, size.set(wide, wide, 1)));
      }
      mesh.instanceMatrix.needsUpdate = true;
      mesh.material.opacity = 0.75 * thin;
      mesh.material.color.setRGB(0.95, 0.93, 0.86).multiplyScalar(0.07 + 0.5 * light);
    },
  };
}

/** Things that can be taken: they are there until they are used up. stories: every episode that is played here, for the things only one of them has (`shows`). */
export function createItems(material, stories = []) {
  const make = (fill) => { const s = createShape(); fill(s); const m = new THREE.Mesh(s.build(), material); m.visible = false; return m; };
  const part = (s) => s.box([-0.18, 0, -0.12], [0.18, 0.1, 0.12], 0x2f6d53).box([-0.15, 0.1, -0.09], [-0.03, 0.13, 0.09], 0xd8c25a).box([0.03, 0.1, -0.09], [0.15, 0.13, 0.02], 0x20292e).box([0.18, 0.02, -0.1], [0.2, 0.08, 0.1], 0xd9dcd8);
  const battery = (s) => s.box([-0.09, 0, -0.05], [0.09, 0.11, 0.05], 0xc9a63a).box([-0.06, 0.11, -0.02], [-0.03, 0.13, 0.02], 0xd9dcd8).box([0.03, 0.11, -0.02], [0.06, 0.13, 0.02], 0xd9dcd8);
  const aid = (s) => s.box([-0.15, 0, -0.1], [0.15, 0.17, 0.1], 0xdfe3dd).box([-0.02, 0.171, -0.06], [0.02, 0.174, 0.06], 0x2c8a57).box([-0.06, 0.171, -0.02], [0.06, 0.174, 0.02], 0x2c8a57).box([-0.05, 0.17, -0.012], [0.05, 0.19, 0.012], 0x59656a);
  const extra = stories.flatMap((e) => e.spots.filter((p) => p.shows).map((p) => { const mesh = make(aid); mesh.position.set(p.at[0], p.y === undefined ? 7 : p.y, p.at[2]); mesh.rotation.y = p.turn || 0; return { mesh, p, story: e.id }; }));
  const dust = createDust();
  const list = { part: make(part), 'drop:part': make(part), battery1: make(battery), battery2: make(battery), tag23: make((s) => s.box([-0.05, 0, -0.03], [0.05, 0.012, 0.03], 0xd9d4c4)) };
  const at = { part: [15.1, 8.012, 10.85], battery1: [26.35, 8.0, 0.5], battery2: [15.1, 8.0, -12.05], tag23: [25.135, 7.265, 11.48] };
  for (const [id, m] of Object.entries(list)) if (at[id]) m.position.set(...at[id]);
  list.part.rotation.y = 1.75;
  list.tag23.rotation.set(0.25, 0, 1.4); // it sticks out of a boot
  return {
    meshes: [...Object.values(list), ...extra.filter((x) => x.p.zone === 'quarters').map((x) => x.mesh)], outside: extra.filter((x) => x.p.zone === 'deck').map((x) => x.mesh), dust: dust.mesh, cloud: dust.cloud, drift: dust.drift,
    update(s) {
      const zone = s.watch ? 'quarters' : s.zone, q = zone === 'quarters';
      for (const x of extra) x.mesh.visible = s.episode === x.story && x.p.zone === zone && !s.done.includes(x.p.id);
      list.part.visible = q && !s.items.includes('part') && !s.dropped.part && !s.flags.dark;
      list.battery1.visible = q && !s.done.includes('s-battery1');
      list.battery2.visible = q && !s.done.includes('s-battery2');
      list.tag23.visible = q && s.notes.includes('bunks') && !s.items.includes('tag23');
      const d = s.dropped.part;
      list['drop:part'].visible = Boolean(d) && d.zone === zone;
      if (d) list['drop:part'].position.set(d.at[0], d.at[1] - 0.28, d.at[2]);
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
