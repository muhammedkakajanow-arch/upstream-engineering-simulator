// The well intervention equipment of the onshore field (ROADMAP 1j): the service pad with the slickline unit and the
// coiled tubing spread, from tools/blender/build_intervention.py (public/assets3d/intervention/<high|mobile>/), and
// the rig-up of one unit at a producing well as the chosen job says (./interventionLayout.js: SCENARIOS). Drawn here:
// the slickline wire from the drum to the stuffing box, the coiled tubing from the reel over the gooseneck into the
// injector, the suction hose, the treating iron and the return line with their flow, the exclusion zone, the words on
// the signs and the moving parts of the unit at work.
// Presentation only and ILLUSTRATIVE (Class C): the motion shows what the machines do, at a pace for the eye.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { t, onLang } from '../i18n/i18n.js';
import { WELLS } from './productionLayout.js';
import { BAYS, CT_STACK, DEFAULT_SCENARIO, FLUIDS_AT, SCENARIOS, STACK_SKID, STAND, TREE_TOPS, ZONES, legScale, yawTowards, zonePosts } from './interventionLayout.js';
import { productionQuality } from './production.js';

/** The models of the field (the toolstring and the BHA are shown in the inspection view only). */
export const INTERVENTION_MODELS = ['int_staging', 'sl_unit', 'sl_pce', 'ct_unit', 'ct_injector', 'ct_pce', 'ct_pump', 'ct_fluids'];
export const interventionFiles = (q) => INTERVENTION_MODELS.flatMap((n) => [`intervention/${q}/${n}.glb`, `intervention/${q}/${n}.json`]);

/** Words on the sign boards of int_staging: centre of the face, normal, size (m), text key. */
const SIGNS = [
  { pos: [-118.53, 1.4, 47.6], n: [1, 0, 0], w: 1.1, h: 0.7, key: 'pad', style: 'info' },
  { pos: [-118.53, 1.4, 50.4], n: [1, 0, 0], w: 0.8, h: 0.8, key: 'entry', style: 'warn' },
];
const WIRE_R = 0.004; // drawn a little thicker than a slickline wire so that it stays visible from a distance
const CT_R = 0.019;
const PERIOD = 16; // s: running in, then pulling out, for the eye
// 1k: radii of what the line runs over (tools/blender/build_intervention.py: SL_R, SHEAVE_R, REEL_R) and wire size
const SL_DRUM_R = 0.56, SHEAVE_R = 0.2, CT_WRAP = 1.42, SL_WIRE = 0.0027;
const COLORS = { pumped: 0x2f8cff, returns: 0xe07a3a };

/** Parts that move in the field besides the turning, running and sliding ones of the model: see setScenario. */
const FIELD_MOVES = ['landing_feet', 'leg_inner', 'tractor', 'control_cab', 'console', 'ct_reel'];
/** m the control cab of the CT unit is raised on its frame at a well, so that the operator sees over the reel to the injector (illustrative). */
export const CT_CAB_LIFT = 1.5;
const CAB_FRAME = { x: [8.85, 11.25], z: [-1.15, 1.15], y: 1.62 }; // corners under the cab, top of the trailer deck

export function createIntervention({ files, parent, tier, prepare, compile, fx = () => {} }) {
  const q = productionQuality(tier);
  const group = new THREE.Group();
  group.name = 'intervention';
  group.visible = false;
  parent.add(group);
  const M = {}; // name -> { scene, info, nodes: Map(move -> [nodes]), rest: Map(node -> position) }
  const info = { scenario: null };
  let tractor = null; // the tractor of the CT unit, moved on its own when the trailer is spotted at a well
  let dyn = null; // what the job adds: wire, tubing, lines, zone, beads
  let signs = null, endLang = () => {};
  let time = 0, drive = 0;
  let scenario = null;
  // 1k: the unit at the well run from its cab (src/app/operate.js): { kind: 'sl' | 'ct', v: view of its model }.
  // While it is set, every moving part follows the state of the model instead of the demonstration motion.
  let op = null;
  const phase = { pumped: 0, returns: 0 };
  const mats = {
    wire: new THREE.MeshStandardMaterial({ color: 0xc9ccd0, metalness: 1, roughness: 0.35, name: 'Wire' }),
    wireLine: new THREE.LineBasicMaterial({ color: 0xaeb4ba, transparent: true, opacity: 0.75, name: 'Wire_Line' }),
    ct: new THREE.MeshStandardMaterial({ color: 0x8e9194, metalness: 0.9, roughness: 0.38, name: 'Steel_Oiled' }),
    iron: new THREE.MeshStandardMaterial({ color: 0x9a9c98, metalness: 0.85, roughness: 0.45, name: 'Steel_Bare' }),
    hose: new THREE.MeshStandardMaterial({ color: 0x1d1e20, metalness: 0, roughness: 0.85, name: 'Rubber' }),
    post: new THREE.MeshStandardMaterial({ color: 0xd8d7cf, roughness: 0.6, name: 'Paint_White' }),
    tape: new THREE.MeshBasicMaterial({ color: 0xd23b2a }),
  };

  async function load() {
    const loaded = await Promise.all(INTERVENTION_MODELS.map(async (name) => {
      const [bytes, json] = await Promise.all([files.bytes(`intervention/${q}/${name}.glb`), files.bytes(`intervention/${q}/${name}.json`)]);
      const glb = await files.model(`intervention/${q}/${name}.glb`, bytes);
      return { name, scene: glb.scene, info: JSON.parse(new TextDecoder().decode(json)) };
    }));
    for (const m of loaded) {
      prepare(m.scene);
      m.scene.name = 'intervention_' + m.name;
      const nodes = new Map(), rest = new Map();
      for (const o of [...m.scene.children]) {
        const mm = /^move_(.+?)__/.exec(o.name);
        if (!mm) continue;
        if (!nodes.has(mm[1])) nodes.set(mm[1], []);
        nodes.get(mm[1]).push(o);
        rest.set(o, o.position.clone());
      }
      M[m.name] = { ...m, nodes, rest };
      mergeStill(M[m.name]);
      group.add(m.scene);
    }
    // the tractor in a group of its own, so that it can stay on the service pad when the trailer goes to a well
    const ct = M.ct_unit;
    tractor = new THREE.Group();
    tractor.name = 'intervention_ct_tractor';
    for (const o of ct.nodes.get('tractor') || []) tractor.add(o);
    group.add(tractor);
    signs = signBoards();
    group.add(signs.mesh);
    endLang = onLang(() => signs.draw());
    setScenario(DEFAULT_SCENARIO);
    group.traverse((o) => { if (o.isMesh && o.material && o.material.isMeshStandardMaterial) fx(o.material); });
    await compile(group);
    group.visible = true;
    return group;
  }

  /**
   * Every part is a node of its own so that the inspection view can take it out; in the field only the parts that move
   * there need that. The others of a model are joined into one mesh per material: far fewer draw calls. The inspection
   * view loads its own copy of the model and keeps all its parts.
   */
  function mergeStill(m) {
    const I = m.info;
    const live = new Set([...Object.keys(I.turn || {}), ...Object.keys(I.conveyor || {}), ...Object.keys(I.shuttle || {}), ...FIELD_MOVES]);
    const bins = new Map();
    for (const o of m.scene.children) {
      if (!o.isMesh || o.isInstancedMesh) continue;
      const mm = /^move_(.+?)__/.exec(o.name);
      if (mm && live.has(mm[1])) continue;
      const g = o.geometry;
      const key = o.material.name + '|' + Object.keys(g.attributes).sort().join(',') + '|' + (g.index ? 'i' : 'n'); // the same surface, moving or not
      if (!bins.has(key)) bins.set(key, []);
      bins.get(key).push(o);
    }
    for (const list of bins.values()) {
      if (list.length < 2) continue;
      const merged = mergeGeometries(list.map((o) => { o.updateMatrix(); return o.geometry.clone().applyMatrix4(o.matrix); }), false);
      if (!merged) continue;
      const fixed = list.find((o) => !/^move_/.test(o.name)) || list[0]; // its material keeps its dirt in place
      const mesh = new THREE.Mesh(merged, fixed.material);
      mesh.name = 'still__' + fixed.material.name;
      mesh.castShadow = mesh.receiveShadow = true;
      for (const o of list) {
        m.scene.remove(o);
        o.geometry.dispose();
        const mm = /^move_(.+?)__/.exec(o.name);
        if (mm) m.nodes.delete(mm[1]);
      }
      m.scene.add(mesh);
    }
  }

  // ------------------------------------------------------------ placing
  const put = (obj, at, yaw = 0) => { obj.position.set(at[0], at[1], at[2]); obj.rotation.set(0, yaw, 0); obj.updateMatrixWorld(true); };
  const world = (name, local) => new THREE.Vector3(...local).applyMatrix4(M[name].scene.matrixWorld);
  const moveNodes = (name, move, f) => { for (const o of M[name].nodes.get(move) || []) f(o, M[name].rest.get(o)); };
  /** A unit parked on the service pad: rear at the bay, facing east. */
  const parkAt = (bay) => [bay[0], 0, bay[1]];

  let frame = null;
  /** The posts and braces the raised cab stands on. */
  function cabFrame() {
    if (frame) return frame;
    frame = new THREE.Group();
    frame.name = 'ct_cab_frame';
    const mat = new THREE.MeshStandardMaterial({ color: 0x5d6368, roughness: 0.55, metalness: 0.6 });
    const h = CT_CAB_LIFT, F = CAB_FRAME;
    const post = new THREE.BoxGeometry(0.14, h, 0.14), brace = new THREE.BoxGeometry(0.06, Math.hypot(h, F.x[1] - F.x[0]), 0.06);
    for (const x of F.x) for (const z of F.z) { const m = new THREE.Mesh(post, mat); m.position.set(x, F.y + h / 2, z); frame.add(m); }
    for (const z of F.z) { const m = new THREE.Mesh(brace, mat); m.position.set((F.x[0] + F.x[1]) / 2, F.y + h / 2, z); m.rotation.z = Math.atan2(F.x[1] - F.x[0], h); frame.add(m); }
    for (const m of frame.children) { m.castShadow = true; m.receiveShadow = true; }
    fx(mat);
    M.ct_unit.scene.add(frame);
    return frame;
  }
  function setScenario(key) {
    const sc = SCENARIOS[key];
    if (!sc || !M.sl_unit) return false;
    scenario = key;
    info.scenario = key;
    clearJob();
    const sl = sc.unit === 'sl', ct = sc.unit === 'ct';
    const w = sc.well ? WELLS[sc.well] : null;
    const top = w ? TREE_TOPS[sc.well] : 0;
    // slickline
    put(M.sl_unit.scene, sl ? sc.truck.at : parkAt(BAYS.sl_unit), sl ? sc.truck.yaw : 0);
    M.sl_pce.scene.visible = sl; // on the service pad its sections lie on the rack
    if (sl) {
      const out = world('sl_unit', M.sl_unit.info.wireOut);
      put(M.sl_pce.scene, [w[0], top, w[2]], yawTowards(w[0], w[2], out.x, out.z));
    }
    // coiled tubing
    const trailerAt = ct ? sc.trailer.at : parkAt(BAYS.ct_unit);
    put(M.ct_unit.scene, trailerAt, ct ? sc.trailer.yaw : 0);
    put(tractor, parkAt(BAYS.ct_unit), 0); // hooked up on the pad, or waiting there alone
    moveNodes('ct_unit', 'landing_feet', (o, r) => { o.position.y = r.y - (ct ? 0.64 : 0); }); // landing legs down under the spotted trailer
    for (const part of ['control_cab', 'console', 'ct_reel']) moveNodes('ct_unit', part, (o, r) => { o.position.y = r.y + (ct ? CT_CAB_LIFT : 0); }); // the cab goes up for the job
    cabFrame().visible = ct;
    put(M.ct_pump.scene, ct ? sc.pump.at : parkAt(BAYS.ct_pump), ct ? sc.pump.yaw : 0);
    put(M.ct_fluids.scene, ct ? sc.fluids.at : [FLUIDS_AT[0], 0, FLUIDS_AT[1]], ct ? sc.fluids.yaw : 0);
    let injBase;
    if (ct) {
      const lw = world('ct_unit', M.ct_unit.info.ctOut);
      put(M.ct_pce.scene, [w[0], top, w[2]], Math.PI / 2); // return outlet of the flow cross to the east, the rams north and south
      injBase = top + CT_STACK;
      put(M.ct_injector.scene, [w[0], injBase, w[2]], yawTowards(w[0], w[2], lw.x, lw.z)); // the gooseneck towards the level wind
    } else {
      put(M.ct_pce.scene, STACK_SKID, 0);
      injBase = STAND[1];
      put(M.ct_injector.scene, STAND, Math.PI); // on its stand, the gooseneck over the free lane of the pad
    }
    const [sleeve, inner] = M.ct_injector.info.legs || [1.6, 1.0];
    moveNodes('ct_injector', 'leg_inner', (o) => { o.scale.y = ct ? legScale(injBase, sleeve, inner) : 0.05; });
    if (sl) drawSlickline(sc, w);
    if (ct) drawCoiledTubing(sc, w);
    for (const m of Object.values(M)) m.scene.updateMatrixWorld(true);
    info.anchors = anchors();
    return true;
  }

  // ------------------------------------------------------------ what a job adds
  function clearJob() {
    if (!dyn) return;
    group.remove(dyn.group);
    dyn.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    dyn = null;
  }
  const tube = (pts, r, mat, name, seg = 8) => {
    const curve = pts instanceof THREE.Curve ? pts : new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.2);
    const m = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(8, Math.round(curve.getLength() * 3)), r, seg, false), mat);
    m.name = name;
    m.castShadow = true;
    return m;
  };
  /** A line laid on the ground between two connections: up and down at the ends, over the ground between. */
  const groundLine = (a, b, y = 0.12) => {
    const d = b.clone().sub(a), n = Math.max(2, Math.round(Math.hypot(d.x, d.z) / 4));
    const pts = [a, new THREE.Vector3(a.x + d.x * 0.03, y + 0.15, a.z + d.z * 0.03)];
    for (let i = 1; i < n; i++) pts.push(new THREE.Vector3(a.x + (d.x * i) / n, y, a.z + (d.z * i) / n));
    pts.push(new THREE.Vector3(b.x - d.x * 0.03, y + 0.15, b.z - d.z * 0.03), b);
    return new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.3);
  };
  function beads(curves, color, name, spacing = 0.9) {
    const L = curves.reduce((s, c) => s + c.getLength(), 0);
    const n = Math.max(4, Math.min(160, Math.round(L / spacing)));
    const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false }), n);
    mesh.name = name;
    mesh.frustumCulled = false;
    return { mesh, curves, L, n };
  }
  /** Posts with a red tape around the rig-up (./interventionLayout.js: ZONES); open where the wire or the tubing passes. */
  function zone(well, reach) {
    const g = new THREE.Group();
    g.name = 'exclusion_zone';
    const pts = zonePosts(ZONES[well]).map(([x, z]) => new THREE.Vector3(x, 0, z));
    const post = new THREE.CylinderGeometry(0.03, 0.03, 1.0, 6).translate(0, 0.5, 0);
    const posts = new THREE.InstancedMesh(post, mats.post, pts.length);
    const m = new THREE.Matrix4();
    pts.forEach((p, i) => posts.setMatrixAt(i, m.makeTranslation(p.x, 0, p.z)));
    posts.name = 'zone_posts';
    const tape = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      if (segmentMeets(a, b, reach.from, reach.to)) continue;
      tape.push(a.x, 0.95, a.z, b.x, 0.95, b.z);
    }
    const tg = new THREE.BufferGeometry();
    tg.setAttribute('position', new THREE.Float32BufferAttribute(tape, 3));
    const lines = new THREE.LineSegments(tg, mats.tape);
    lines.name = 'zone_tape';
    g.add(posts, lines);
    return g;
  }
  function drawSlickline(sc, w) {
    const g = new THREE.Group();
    g.name = 'slickline_job';
    const out = world('sl_unit', M.sl_unit.info.wireOut), into = world('sl_pce', M.sl_pce.info.wireIn);
    const sag = out.clone().lerp(into, 0.5);
    sag.y -= 0.08;
    const span = new THREE.QuadraticBezierCurve3(out, sag, into);
    g.add(tube(span, WIRE_R, mats.wire, 'slickline_wire', 4));
    // the wire is a few millimetres thick: from afar the tube is thinner than a pixel, so a line of one pixel follows it
    const glint = new THREE.Line(new THREE.BufferGeometry().setFromPoints(span.getPoints(24)), mats.wireLine);
    glint.name = 'slickline_wire_line';
    g.add(glint);
    g.add(zone(sc.well, { from: into, to: out }));
    dyn = { group: g, beads: [], kind: 'sl' };
    group.add(g);
  }
  function drawCoiledTubing(sc, w) {
    const g = new THREE.Group();
    g.name = 'ct_job';
    const inj = M.ct_injector;
    const a = world('ct_injector', inj.info.ctIn), b = world('ct_unit', M.ct_unit.info.ctOut);
    const dir = new THREE.Vector3(...inj.info.ctDir).transformDirection(inj.scene.matrixWorld);
    const L = a.distanceTo(b);
    const back = new THREE.Vector3(-1, 0.15, 0).transformDirection(M.ct_unit.scene.matrixWorld); // leaving the level wind towards the well
    const span = new THREE.CubicBezierCurve3(a, a.clone().addScaledVector(dir, L * 0.3), b.clone().addScaledVector(back, L * 0.35), b);
    g.add(tube(span, CT_R, mats.ct, 'ct_span', 10));
    // fluid: tank → filter → suction hose → pump → treating iron → reel swivel → down the tubing; returns: flow cross → choke → return tank
    const suction = groundLine(world('ct_fluids', M.ct_fluids.info.filteredOut), world('ct_pump', M.ct_pump.info.suctionIn), 0.1);
    const iron = groundLine(world('ct_pump', M.ct_pump.info.dischargeOut), world('ct_unit', M.ct_unit.info.fluidIn), 0.2);
    const ret = groundLine(world('ct_pce', M.ct_pce.info.returnOut), world('ct_fluids', M.ct_fluids.info.returnIn), 0.12);
    g.add(tube(suction, 0.055, mats.hose, 'ct_suction_hose'), tube(iron, 0.04, mats.iron, 'ct_treating_iron'), tube(ret, 0.04, mats.iron, 'ct_return_line'));
    const pumped = beads([suction, iron], COLORS.pumped, 'flow_pumped'), returns = beads([ret], COLORS.returns, 'flow_returns');
    g.add(pumped.mesh, returns.mesh);
    g.add(zone(sc.well, { from: a, to: b }));
    // paint marks round the tubing, moved by the operator's run (1k); at rest until then
    const n = Math.max(6, Math.round(span.getLength() / 0.9));
    const marks = new THREE.InstancedMesh(new THREE.CylinderGeometry(CT_R * 1.12, CT_R * 1.12, 0.06, 10), new THREE.MeshStandardMaterial({ color: 0xe8e4da, roughness: 0.6, name: 'Paint_White' }), n);
    marks.name = 'ct_marks';
    marks.frustumCulled = false;
    g.add(marks);
    dyn = { group: g, beads: [pumped, returns], kind: 'ct', marks: { mesh: marks, curve: span, L: span.getLength(), n }, lines: { suction: suction.getLength(), iron: iron.getLength(), returns: ret.getLength(), span: span.getLength() } };
    moveMarks(0);
    group.add(g);
  }

  // ------------------------------------------------------------ moving parts of the unit at work
  const tmpA = new THREE.Vector3(), tmpP = new THREE.Vector3(), tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion();
  const Y_UP = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1);
  /** dv: the drive of the turning and conveyed parts; lw: the level wind as a share of its stroke (-1..1), else by time. */
  function animate(name, dt, dv = drive, lw = null) {
    const m = M[name], I = m.info;
    for (const [move, spec] of Object.entries(I.turn || {})) {
      let a = dv * spec.rate;
      if (spec.wrap) a = ((a % spec.wrap) + spec.wrap) % spec.wrap;
      moveNodes(name, move, (o) => o.quaternion.setFromAxisAngle(tmpA.set(...spec.axis), a));
    }
    for (const [move, spec] of Object.entries(I.conveyor || {})) {
      const d = (((dv * spec.speed) % spec.pitch) + spec.pitch) % spec.pitch;
      moveNodes(name, move, (o, r) => o.position.set(r.x + spec.axis[0] * d, r.y + spec.axis[1] * d, r.z + spec.axis[2] * d));
    }
    for (const [move, spec] of Object.entries(I.shuttle || {})) {
      if (move === 'toolstring') continue; // in the field the toolstring is down the well
      const d = (lw === null ? Math.sin((time / spec.period) * Math.PI * 2) : lw) * spec.amp;
      moveNodes(name, move, (o, r) => o.position.set(r.x + spec.axis[0] * d, r.y + spec.axis[1] * d, r.z + spec.axis[2] * d));
    }
    void dt;
  }
  function moveBeads(dt, at = null) {
    for (const b of dyn.beads) {
      const run = at ? at[b.mesh.name] : time * 1.2;
      b.mesh.visible = run !== null;
      if (run === null) continue;
      for (let i = 0; i < b.n; i++) {
        let s = (((i / b.n) * b.L + run) % b.L), k = 0;
        while (k < b.curves.length - 1 && s > b.curves[k].getLength()) { s -= b.curves[k].getLength(); k++; }
        b.curves[k].getPointAt(Math.min(1, s / b.curves[k].getLength()), tmpP);
        tmpP.y += 0.1;
        b.mesh.setMatrixAt(i, tmpM.makeTranslation(tmpP.x, tmpP.y, tmpP.z));
      }
      b.mesh.instanceMatrix.needsUpdate = true;
    }
    void dt;
  }
  function update(dt) {
    if (!group.visible || !scenario) return;
    time += dt;
    const sc = SCENARIOS[scenario];
    if (!sc.unit) return;
    if (op && op.kind === sc.unit) { driveByHand(dt); return; }
    drive += dt * (Math.floor(time / PERIOD) % 2 ? -1 : 1); // running in, then pulling out
    if (sc.unit === 'sl') { animate('sl_unit', dt); animate('sl_pce', dt); }
    else { animate('ct_unit', dt); animate('ct_injector', dt); moveBeads(dt); }
  }
  /** A triangle wave -1..1 of u: the level wind goes across the drum and back, one wrap of line after the other. */
  const zigzag = (u) => 1 - 4 * Math.abs((((u + 0.25) % 1) + 1) % 1 - 0.5);
  /**
   * The unit as the operator runs it. travel: metres of wire or tubing that went into the well (less what came out).
   * The drum or reel turns by travel / radius of its outer wrap, the measuring wheel and the sheaves by travel / their
   * radius, the injector chains move by travel, the level wind lays one wrap beside the other; the fluid moves at the
   * pump rate and comes back at the rate of the returns.
   */
  function driveByHand(dt) {
    const v = op.v;
    if (op.kind === 'sl') {
      const turns = v.travel / (2 * Math.PI * SL_DRUM_R);
      animate('sl_unit', dt, v.travel / (SL_DRUM_R * 1.2), zigzag((turns * SL_WIRE) / (2 * 0.45)));
      animate('sl_pce', dt, v.travel / (SHEAVE_R * 2.0));
      return;
    }
    const turns = v.travel / (2 * Math.PI * CT_WRAP);
    animate('ct_unit', dt, v.travel / (CT_WRAP * 0.18), zigzag((turns * 2 * CT_R) / (2 * 0.85)));
    animate('ct_injector', dt, v.travel / 0.12);
    phase.pumped += (dt * 1.2 * v.rate) / 150;
    phase.returns += (dt * 1.2 * v.returns) / 150;
    moveBeads(dt, { flow_pumped: v.rate > 1 ? phase.pumped : null, flow_returns: v.returns > 1 ? phase.returns : null });
    if (dyn && dyn.marks) moveMarks(v.travel);
  }
  /** Paint marks on the tubing between the reel and the injector: one sees the tubing go in or come out. */
  function moveMarks(travel) {
    const k = dyn.marks, gap = k.L / k.n;
    for (let i = 0; i < k.n; i++) {
      const s = ((((i * gap + travel) % k.L) + k.L) % k.L); // from the reel towards the injector
      const u = 1 - s / k.L;
      k.curve.getPointAt(u, tmpP);
      k.curve.getTangentAt(u, tmpA);
      tmpQ.setFromUnitVectors(Y_UP, tmpA);
      k.mesh.setMatrixAt(i, tmpM.compose(tmpP, tmpQ, ONE));
    }
    k.mesh.instanceMatrix.needsUpdate = true;
  }

  // ------------------------------------------------------------ where the markers stand, for the catalogue
  function boxOf(objs) {
    const b = new THREE.Box3();
    for (const o of objs) if (o && o.visible !== false) b.expandByObject(o);
    return b;
  }
  function anchors() {
    const sc = SCENARIOS[scenario];
    const r = (v) => Math.round(v * 10) / 10;
    const box = (objs, up = 1.2) => { const b = boxOf(objs); const c = b.getCenter(new THREE.Vector3()); return { anchor: [r(c.x), r(b.max.y + up), r(c.z)], bounds: [b.min.toArray().map(r), b.max.toArray().map(r)] }; };
    return {
      area: { anchor: [-123.2, 4.6, 61], bounds: [[-126.4, 0, 48.6], [-119.2, 3, 73.6]] }, // the storage side: racks, container, stands
      sl: box(sc.unit === 'sl' ? [M.sl_unit.scene, M.sl_pce.scene] : [M.sl_unit.scene]),
      ct: box(sc.unit === 'ct' ? [M.ct_unit.scene, M.ct_injector.scene, M.ct_pce.scene] : [M.ct_unit.scene, tractor]),
      pump: box([M.ct_pump.scene, M.ct_fluids.scene]),
    };
  }

  // ------------------------------------------------------------ words on the signs
  function signBoards() {
    const W = 256, H = 160;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H * SIGNS.length;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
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
    mesh.name = 'intervention_signs';
    function draw() {
      const x = canvas.getContext('2d');
      SIGNS.forEach((s, i) => {
        const y0 = i * H;
        x.fillStyle = s.style === 'warn' ? '#b3261e' : '#d8d7cf';
        x.fillRect(0, y0, W, H);
        x.fillStyle = s.style === 'warn' ? '#ffffff' : '#1e1f21';
        x.textAlign = 'center';
        x.textBaseline = 'middle';
        const lines = t('intervention.signs.' + s.key).split('\n');
        const size = Math.min(40, Math.floor((H - 20) / lines.length / 1.15));
        x.font = `bold ${size}px sans-serif`;
        lines.forEach((l, k) => x.fillText(l, W / 2, y0 + H / 2 + (k - (lines.length - 1) / 2) * size * 1.15, W - 16));
      });
      tex.needsUpdate = true;
    }
    draw();
    return { mesh, draw };
  }

  return {
    group, load, info, quality: q,
    update,
    setScenario,
    get scenario() { return scenario; },
    /** for the checks: the lengths of what the job draws, the unit at work */
    get job() { return dyn ? { kind: dyn.kind, lines: dyn.lines || null, drive, operated: Boolean(op && op.kind === dyn.kind) } : null; },
    /** 1k: the unit at the well follows its operator (kind 'sl' or 'ct', v: view of src/ops/units/*.js), or null. */
    operate(kind, v) { op = v ? { kind, v } : null; },
    /** The models, for the operator's seat (src/scene/fieldOps.js: station). */
    get models() { return M; },
    dispose() { endLang(); clearJob(); },
  };
}

/** Does the segment a-b (plan) cross the segment c-d? */
function segmentMeets(a, b, c, d) {
  const o = (p, q, r) => Math.sign((q.x - p.x) * (r.z - p.z) - (q.z - p.z) * (r.x - p.x));
  return o(a, b, c) !== o(a, b, d) && o(c, d, a) !== o(c, d, b);
}
