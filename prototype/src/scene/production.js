// The onshore production area (ROADMAP 1i): three producing wells with a beam pump, an electric submersible pump and
// a hydraulic jet pump, their surface equipment and the field infrastructure, from tools/blender/build_production.py
// (public/assets3d/production/<high|mobile>/). Drawn here: the moving beam pump, the gathering line that leaves the pad
// towards the horizon, the overhead power line from the field line, and the words on the signs.
// Presentation only and ILLUSTRATIVE (Class C). The beam pump turns at a slow teaching pace; nothing is computed back.
import * as THREE from 'three';
import { t, onLang } from '../i18n/i18n.js';
import { beamPose } from '../learn/lift.js';
import { terrainHeight, poleGeometry, FIELD_ROAD } from './terrain.js';
import { GATHERING, SPUR_POLES, WELLS } from './productionLayout.js';

export const PRODUCTION_MODELS = ['field', 'srp_unit', 'esp_surface', 'jet_surface'];
export const COMPLETIONS = { srp: 'srp_completion', esp: 'esp_completion', jet: 'jet_completion' };
/** Which quality a graphics tier draws: the finer HIGH set only on tier high, MOBILE everywhere else. */
export const productionQuality = (tier) => (tier === 'high' ? 'high' : 'mobile');
/** The files of one quality, in the order in which they are fetched. */
export const productionFiles = (q) => PRODUCTION_MODELS.flatMap((n) => [`production/${q}/${n}.glb`, `production/${q}/${n}.json`]);
export const completionFiles = (q) => Object.values(COMPLETIONS).flatMap((n) => [`production/${q}/${n}.glb`, `production/${q}/${n}.json`]);

const PIPE_Y = 0.55, PIPE_R = 0.08;
/** Words on the sign boards of build_production.py: centre of the face, normal, size (m), text key. */
const SIGNS = [
  { pos: [-109.2, 1.4, 42.37], n: [0, 0, 1], w: 1.0, h: 0.7, key: 'pad', style: 'info' },
  { pos: [-118.8, 1.4, 42.37], n: [0, 0, 1], w: 0.7, h: 0.7, key: 'entry', style: 'warn' },
  { pos: [WELLS.srp[0] + 4.37, 1.3, WELLS.srp[2] + 4.0], n: [1, 0, 0], w: 0.6, h: 0.45, key: 'srp', style: 'info' },
  { pos: [WELLS.esp[0] + 4.37, 1.3, WELLS.esp[2] + 4.0], n: [1, 0, 0], w: 0.6, h: 0.45, key: 'esp', style: 'info' },
  { pos: [WELLS.jet[0] + 4.37, 1.3, WELLS.jet[2] + 4.0], n: [1, 0, 0], w: 0.6, h: 0.45, key: 'jet', style: 'info' },
  { pos: [-98.33, 1.3, 15.6], n: [1, 0, 0], w: 0.7, h: 0.5, key: 'manifold', style: 'info' },
  { pos: [-119.73, 1.4, 32.9], n: [1, 0, 0], w: 0.5, h: 0.5, key: 'power', style: 'warn' },
];

/** Crank of the beam pump: turns per second (slow, for the eye). */
export const CRANK_SPEED = 0.16;

export function createProduction({ files, parent, tier, prepare, compile, fx = () => {} }) {
  const q = productionQuality(tier);
  const group = new THREE.Group();
  group.name = 'production';
  group.visible = false;
  parent.add(group);
  let srp = null; // { linkage, crank, beam, pitman, rod, bridle, well, rest }
  let signs = null, endLang = () => {};
  let theta = 0;
  const info = {};

  async function load() {
    const loaded = await Promise.all(PRODUCTION_MODELS.map(async (name) => {
      const [bytes, json] = await Promise.all([files.bytes(`production/${q}/${name}.glb`), files.bytes(`production/${q}/${name}.json`)]);
      const glb = await files.model(`production/${q}/${name}.glb`, bytes);
      return { name, scene: glb.scene, info: JSON.parse(new TextDecoder().decode(json)) };
    }));
    for (const m of loaded) {
      prepare(m.scene);
      m.scene.name = 'production_' + m.name;
      group.add(m.scene);
      info[m.name] = m.info;
    }
    bindBeamPump(loaded.find((m) => m.name === 'srp_unit'));
    group.add(gatheringLine(), powerSpur());
    signs = signBoards();
    group.add(signs.mesh);
    endLang = onLang(() => signs.draw());
    group.traverse((o) => { if (o.isMesh && o.material && o.material.isMeshStandardMaterial) fx(o.material); });
    await compile(group);
    group.visible = true;
    return group;
  }

  // ------------------------------------------------------------ beam pump
  function bindBeamPump(m) {
    const L = m.info.linkage;
    const nodes = (name) => m.scene.children.filter((o) => o.name.startsWith('move_' + name + '__'));
    const [wx, , wz] = m.info.well;
    const rest = (list) => list.map((o) => ({ o, p: o.position.clone() }));
    srp = { L, well: [wx, wz], crank: rest(nodes('crank')), beam: rest(nodes('beam')), pitman: rest(nodes('pitman')), rod: rest(nodes('rod')), bridle: rest(nodes('bridle')) };
    const p0 = beamPose(L, 0);
    srp.pitman0 = Math.atan2(p0.pin[1] - p0.eq[1], p0.pin[0] - p0.eq[0]);
    srp.eq0 = p0.eq;
  }
  function driveBeamPump(dt) {
    if (!srp) return;
    theta -= dt * CRANK_SPEED * Math.PI * 2; // turns towards the well at the top
    const p = beamPose(srp.L, theta);
    for (const { o } of srp.crank) o.rotation.z = theta;
    for (const { o } of srp.beam) o.rotation.z = p.phi;
    const a = Math.atan2(p.pin[1] - p.eq[1], p.pin[0] - p.eq[0]);
    for (const { o, p: r } of srp.pitman) { o.position.set(r.x + p.eq[0] - srp.eq0[0], r.y + p.eq[1] - srp.eq0[1], r.z); o.rotation.z = a - srp.pitman0; }
    for (const { o, p: r } of srp.rod) o.position.y = r.y + p.rod;
    const top = srp.L.saddle[1];
    for (const { o } of srp.bridle) o.scale.y = Math.max(0.05, top - (srp.L.rod_mid + p.rod));
    info.pose = p;
  }

  // ------------------------------------------------------------ gathering line to the horizon
  function gatheringLine() {
    const pts = [];
    for (let i = 1; i < GATHERING.length; i++) {
      const [ax, az] = GATHERING[i - 1], [bx, bz] = GATHERING[i];
      const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 6));
      for (let k = i === 1 ? 0 : 1; k <= n; k++) {
        const x = ax + ((bx - ax) * k) / n, z = az + ((bz - az) * k) / n;
        pts.push(new THREE.Vector3(x, Math.max(0, terrainHeight(x, z)) + PIPE_Y + (pts.length ? 0.12 : 0), z));
      }
    }
    pts[0].y = PIPE_Y;
    const path = new THREE.CurvePath();
    for (let i = 1; i < pts.length; i++) path.add(new THREE.LineCurve3(pts[i - 1], pts[i]));
    const mat = new THREE.MeshStandardMaterial({ color: 0x6b4a32, metalness: 0.2, roughness: 0.6, name: 'Paint_Brown' });
    const pipe = new THREE.Mesh(new THREE.TubeGeometry(path, pts.length - 1, PIPE_R, 8, false), mat);
    pipe.name = 'gathering_line';
    pipe.castShadow = pipe.receiveShadow = true;
    // supports: a post and a cross bar every 8 m near the pad, sparser further out; yellow marker posts every 100 m
    const supports = [], markers = [];
    let run = 0;
    for (let i = 1; i < pts.length; i++) {
      run += pts[i].distanceTo(pts[i - 1]);
      const far = pts[i].distanceTo(pts[0]);
      if (far < 700 && i % (far < 200 ? 1 : 2) === 0) supports.push(pts[i]);
      if (Math.floor(run / 100) !== Math.floor((run - pts[i].distanceTo(pts[i - 1])) / 100)) markers.push(pts[i]);
    }
    const post = new THREE.BoxGeometry(0.12, 1, 0.12).translate(0, 0.5, 0);
    const posts = new THREE.InstancedMesh(post, new THREE.MeshStandardMaterial({ color: 0xa3a8aa, metalness: 1, roughness: 0.58, name: 'Steel_Galv' }), supports.length);
    const m = new THREE.Matrix4();
    supports.forEach((p, i) => { const g = terrainHeight(p.x, p.z); posts.setMatrixAt(i, m.makeScale(1, Math.max(0.1, p.y - PIPE_R - g), 1).setPosition(p.x, g - 0.05, p.z)); });
    posts.castShadow = true;
    posts.name = 'gathering_supports';
    const sign = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.05, 1.4, 6).translate(0, 0.7, 0), new THREE.MeshStandardMaterial({ color: 0xd79c1d, roughness: 0.5, name: 'Paint_Yellow' }), markers.length);
    markers.forEach((p, i) => sign.setMatrixAt(i, m.makeTranslation(p.x + 1.4, terrainHeight(p.x + 1.4, p.z) - 0.05, p.z)));
    sign.name = 'gathering_markers';
    const g = new THREE.Group();
    g.name = 'gathering';
    g.add(pipe, posts, sign);
    info.gathering = { points: pts.length, length: Math.round(run), supports: supports.length, end: pts[pts.length - 1].toArray().map((v) => Math.round(v)) };
    return g;
  }

  // ------------------------------------------------------------ overhead line from the field line to the substation
  function powerSpur() {
    // the pole of the field line nearest to the road junction, the same formula as in ./terrain.js
    const curve = new THREE.CatmullRomCurve3(FIELD_ROAD.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
    let start = null;
    for (let i = 0; i < 26; i++) {
      const tt = 0.08 + (0.84 * i) / 25;
      const c = curve.getPointAt(tt), tan = curve.getTangentAt(tt);
      const p = [c.x - tan.z * 16, c.z + tan.x * 16];
      if (!start || Math.hypot(p[0] + 90, p[1] - 150) < Math.hypot(start[0] + 90, start[1] - 150)) start = p;
    }
    const way = [start, ...SPUR_POLES];
    const geo = poleGeometry();
    const poles = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0x5b4a39, roughness: 1, name: 'Wood' }), way.length - 2);
    const m = new THREE.Matrix4();
    const tops = [];
    way.forEach(([x, z], i) => {
      const [nx, nz] = way[Math.min(i + 1, way.length - 1)], [px, pz] = way[Math.max(i - 1, 0)];
      const yaw = Math.atan2(-(nz - pz), nx - px);
      const y = terrainHeight(x, z);
      m.makeRotationY(yaw).setPosition(x, y - 0.1, z);
      if (i > 0 && i < way.length - 1) poles.setMatrixAt(i - 1, m);
      if (i === way.length - 1) tops.push([-1.2, 0, 1.2].map((o) => new THREE.Vector3(x + 0.0, 9.55, z + o * 0.0 + (o ? o : 0)))); // crossarm of the terminal pole runs along z
      else tops.push([-1.05, 0, 1.05].map((o) => new THREE.Vector3(0, o === 0 ? 9.2 : 8.8, o).applyMatrix4(m)));
    });
    const wire = [];
    for (let i = 1; i < tops.length; i++) for (let w = 0; w < 3; w++) {
      const a = tops[i - 1][w], b = tops[i][w];
      let prev = a;
      for (let s = 1; s <= 6; s++) { const k = s / 6; const p = a.clone().lerp(b, k); p.y -= Math.sin(Math.PI * k) * 0.9; wire.push(prev.x, prev.y, prev.z, p.x, p.y, p.z); prev = p; }
    }
    const wg = new THREE.BufferGeometry();
    wg.setAttribute('position', new THREE.Float32BufferAttribute(wire, 3));
    const lines = new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: 0x2a2a2a, transparent: true, opacity: 0.55 }));
    poles.castShadow = true;
    const g = new THREE.Group();
    g.name = 'power_spur';
    g.add(poles, lines);
    info.spur = way.length;
    return g;
  }

  // ------------------------------------------------------------ words on the signs
  function signBoards() {
    const W = 256, H = 160;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H * SIGNS.length;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    const pos = [], uv = [], idx = [];
    SIGNS.forEach((s, i) => {
      const n = new THREE.Vector3(...s.n), side = new THREE.Vector3(n.z, 0, -n.x), up = new THREE.Vector3(0, 1, 0);
      const c = new THREE.Vector3(...s.pos);
      const v0 = 1 - (i + 1) / SIGNS.length, v1 = 1 - i / SIGNS.length;
      for (const [a, b, u, v] of [[-1, -1, 0, v0], [1, -1, 1, v0], [1, 1, 1, v1], [-1, 1, 0, v1]]) {
        const p = c.clone().addScaledVector(side, (a * s.w) / 2).addScaledVector(up, (b * s.h) / 2);
        pos.push(p.x, p.y, p.z);
        uv.push(u, v);
      }
      idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2 }));
    mesh.name = 'production_signs';
    function draw() {
      const x = canvas.getContext('2d');
      SIGNS.forEach((s, i) => {
        const y0 = i * H;
        const w = s.w >= s.h ? W : Math.round((W * s.w) / s.h);
        x.fillStyle = s.style === 'warn' ? '#b3261e' : '#d8d7cf';
        x.fillRect(0, y0, W, H);
        x.fillStyle = s.style === 'warn' ? '#ffffff' : '#1e1f21';
        x.textAlign = 'center';
        x.textBaseline = 'middle';
        const lines = t('production.signs.' + s.key).split('\n');
        const size = Math.min(44, Math.floor((H - 20) / lines.length / 1.15));
        x.font = `bold ${size}px sans-serif`;
        lines.forEach((l, k) => x.fillText(l, W / 2, y0 + H / 2 + (k - (lines.length - 1) / 2) * size * 1.15, W - 16));
        void w;
      });
      tex.needsUpdate = true;
    }
    draw();
    return { mesh, draw };
  }

  return {
    group, load, info, quality: q,
    update(dt) { if (group.visible) driveBeamPump(dt); },
    /** Crank angle (rad) and beam pose, for the checks. */
    get pose() { return info.pose || null; },
    dispose() { endLang(); },
  };
}
