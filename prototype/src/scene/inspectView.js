// The inspection view of a down-hole completion (ROADMAP 1i): the generated model on a clean stage of its own,
// turned, zoomed and moved by touch or mouse, with parts to select, a section through the well axis, clear or
// hidden outer shells, an exploded view and the motion of the lift. Drawn with the renderer of the world while the
// world is not drawn. Reads the model and its JSON (tools/blender/build_production.py); simulation is not touched.
import * as THREE from 'three';
import { ASSEMBLIES, direction, explodeMoveOf, explodeOffset, followerOf, hiddenByVariant, jarStroke, partOfNode, partsOf } from '../learn/completions.js';
import { along, rodPumpPhase } from '../learn/lift.js';

const BG = 0x1d2630;
const SELECT = new THREE.Color(0x3fd0ff);
const OPEN = new THREE.Color(0x3ecf6e), SHUT = new THREE.Color(0xe0523f);
const CUT = new THREE.Color(0xc9733a); // the faces the section cuts open: one flat colour, as on a drawing
const FLOW_COLORS = { power: 0x2f8cff, produced: 0xd8a24a, mixed: 0xe07a3a, gas: 0xd9e4ee, pumped: 0x2f8cff, returns: 0xe07a3a };
const STROKE_PERIOD = 4.0; // seconds per pump stroke in the view: slowed down to be followed, not a rate of the unit
const SPIN = 2.2; // rad/s of the ESP shafts in the view: slowed down to be seen, not a speed of the motor

/** Orbit state → camera. Pure: tested without WebGL. */
export function orbitCamera(o, out = new THREE.Vector3()) {
  const ce = Math.cos(o.el);
  return out.set(o.target[0] + o.dist * ce * Math.sin(o.az), o.target[1] + o.dist * Math.sin(o.el), o.target[2] + o.dist * ce * Math.cos(o.az));
}

export function createInspectView({ renderer, dress = () => {}, reflections = null }) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(BG);
  scene.environment = reflections;
  scene.environmentIntensity = 0.55;
  scene.add(new THREE.HemisphereLight(0xdfe9f3, 0x2a3038, 1.1));
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(3, 5, 6);
  const rim = new THREE.DirectionalLight(0xbfd7ff, 0.9);
  rim.position.set(-5, 2, -4);
  scene.add(key, rim);
  const camera = new THREE.PerspectiveCamera(35, 1, 0.02, 200);
  const pivot = new THREE.Group(); // turns the model on its side on a wide screen
  scene.add(pivot);

  const cutUniform = { value: 0 };
  const localCut = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0); // keeps the half behind the well axis
  const worldCut = new THREE.Plane();
  const planes = [worldCut];

  let model = null, info = null, key_ = null;
  const parts = new Map(); // id → { meshes, nodes: [{ node, base }], move, size, centre }
  const mats = []; // every material of the model: { m, base: { color, emissive, opacity } }
  const state = { exploded: 0, explodeTo: 0, section: false, casing: 'shown', isolate: false, selected: null, running: true, flow: true, phase: 0, time: 0, lying: false, variant: null, drive: 0 };
  let follow = {}, hidden = new Set(); // pieces that follow a part; the moves of the toolstrings not chosen
  const orbit = { az: 0.3, el: 0.15, dist: 4, target: [0, 0, 0] };
  const goal = { ...orbit, target: [0, 0, 0] };
  let fit = null;
  const flows = [];
  const inset = { right: 0, bottom: 0, top: 0 }; // CSS px of the canvas covered by the panel, the tools and the title
  const view = { tanV: 0.3, tanH: 0.3, free: 1 }; // half-angle tangents of the free part of the picture
  const xray = []; // the selected part drawn once more through everything in front of it, faintly

  // ------------------------------------------------------------ materials
  function ownMaterial(src) {
    const m = src.clone();
    dress(m);
    m.side = THREE.DoubleSide;
    m.clippingPlanes = planes;
    m.clipShadows = false;
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uCut = cutUniform;
      shader.uniforms.uCutColor = { value: CUT };
      shader.fragmentShader = shader.fragmentShader
        .replace('void main() {', 'uniform float uCut;\nuniform vec3 uCutColor;\nvoid main() {')
        .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n\tif (uCut > 0.5 && !gl_FrontFacing) gl_FragColor = vec4(uCutColor, 1.0);');
    };
    m.customProgramCacheKey = () => 'inspect-cut';
    mats.push({ m, base: { color: m.color.clone(), emissive: m.emissive ? m.emissive.clone() : null, emissiveIntensity: m.emissiveIntensity || 0, opacity: m.opacity, transparent: m.transparent, depthWrite: m.depthWrite } });
    return m;
  }

  // ------------------------------------------------------------ loading
  function open(loaded, k) {
    close();
    key_ = k;
    info = loaded.info;
    model = loaded.scene;
    pivot.rotation.set(0, 0, 0); // part boxes are measured in the coordinates of the model
    pivot.userData.set = false;
    pivot.updateMatrixWorld(true);
    fit = null;
    pivot.add(model);
    const moves = info.moves || {};
    follow = info.follow || {};
    const ids = partsOf(k, moves, follow);
    for (const id of ids) parts.set(id, { id, meshes: [], nodes: [], move: moves[id], size: [0, 0, 0], centre: [0, 0, 0] });
    model.updateMatrixWorld(true);
    model.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = o.receiveShadow = false;
      o.material = ownMaterial(o.material); // one material per mesh: one part can glow or clear alone
      const name = partOfNode(o.name);
      const id = name && followerOf(name, moves[name], follow);
      const p = parts.get(id);
      o.userData.move = name;
      if (p) { p.meshes.push(o); o.userData.part = id; } else o.userData.part = null;
    });
    // nodes that slide: the mesh or its parent carries the move
    for (const [name, mv] of Object.entries(moves)) {
      const p = parts.get(followerOf(name, mv, follow));
      if (!p) continue;
      for (const node of mv.nodes || []) {
        const o = model.getObjectByName(node);
        if (o) p.nodes.push({ node: o, base: o.position.clone(), move: mv, name });
      }
    }
    const box = new THREE.Box3();
    for (const p of parts.values()) {
      box.makeEmpty();
      for (const m of p.meshes) box.expandByObject(m);
      if (box.isEmpty()) continue;
      const s = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
      p.size = [s.x, s.y, s.z];
      p.centre = [c.x, c.y, c.z];
    }
    const spec = ASSEMBLIES[k];
    Object.assign(state, { exploded: 0, explodeTo: 0, section: false, casing: 'shown', isolate: false, selected: null, running: true, flow: true, phase: 0, time: 0, variant: spec.variants ? spec.variants[0] : null, drive: 0 });
    hidden = hiddenByVariant(info.variants, state.variant);
    buildFlows();
    applyLook();
    reset(true);
    return [...parts.keys()];
  }

  function close() {
    if (model) {
      pivot.remove(model);
      model.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    }
    for (const m of xray) m.parent.remove(m);
    xray.length = 0;
    for (const { m } of mats) m.dispose(); // textures are the shared ones of the world: they stay
    clearFlows();
    mats.length = 0;
    parts.clear();
    model = null;
    info = null;
  }

  // ------------------------------------------------------------ flow paths: small beads running along the paths of the model
  const flowPaths = () => (info.variantFlow && info.variantFlow[state.variant]) || info.flow || {};
  function clearFlows() {
    for (const f of flows) { pivot.remove(f.mesh); f.mesh.geometry.dispose(); f.mesh.material.dispose(); }
    flows.length = 0;
  }
  function buildFlows() {
    const spec = ASSEMBLIES[key_];
    for (const name of spec.flows) {
      const pts = flowPaths()[name];
      if (!pts || pts.length < 2) continue;
      let len = 0;
      for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]);
      const n = Math.max(8, Math.min(90, Math.round(len / 0.09)));
      const mat = new THREE.MeshBasicMaterial({ color: FLOW_COLORS[name] || 0xffffff, depthTest: false, transparent: true, opacity: 0.85 });
      const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.009, 8, 6), mat, n);
      mesh.renderOrder = 10;
      mesh.frustumCulled = false;
      pivot.add(mesh);
      flows.push({ name, pts, mesh, n, len, speed: name === 'power' ? 0.9 : 0.5 });
    }
  }
  const tmpM = new THREE.Matrix4(), tmpV = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), tmpA = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  function updateFlows(dt) {
    const up = key_ === 'srp' ? rodPumpPhase(state.phase).up : true;
    for (const f of flows) {
      f.mesh.visible = state.flow && state.exploded < 0.02; // the paths run through the assembled pump
      if (!f.mesh.visible) continue;
      if (state.running && up) f.shift = ((f.shift || 0) + (dt * f.speed) / f.len) % 1;
      for (let i = 0; i < f.n; i++) {
        const p = along(f.pts, ((i / f.n + (f.shift || 0)) % 1));
        tmpV.set(p[0], p[1], p[2]);
        f.mesh.setMatrixAt(i, tmpM.compose(tmpV, tmpQ, one));
      }
      f.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  // ------------------------------------------------------------ looks: selection, shells, isolation, section
  function applyLook() {
    const spec = ASSEMBLIES[key_];
    const phase = key_ === 'srp' ? rodPumpPhase(state.phase) : null;
    const selectedMats = new Set(), openMats = new Map();
    const sel = state.selected && parts.get(state.selected);
    if (sel) for (const m of sel.meshes) selectedMats.add(m.material);
    if (phase && state.running) {
      for (const [id, open] of [['travelling_valve', phase.travelling], ['standing_valve', phase.standing]]) {
        const p = parts.get(id);
        if (p) for (const m of p.meshes) openMats.set(m.material, open);
      }
    }
    const hiddenMoves = hidden;
    for (const p of parts.values()) {
      const outer = spec.outer.includes(p.id);
      const hidden = (outer && state.casing === 'hidden' && p !== sel) || hiddenMoves.has(p.id);
      const ghost = !hidden && p !== sel && ((outer && state.casing === 'ghost') || Boolean(state.isolate && sel));
      for (const mesh of p.meshes) {
        mesh.visible = !hidden && !hiddenMoves.has(mesh.userData.move);
        mesh.material.userData.ghost = ghost;
      }
    }
    for (const { m, base } of mats) {
      const ghost = Boolean(m.userData.ghost);
      m.transparent = ghost || base.transparent;
      m.opacity = ghost ? (state.isolate ? 0.08 : 0.14) : base.opacity;
      m.depthWrite = ghost ? false : base.depthWrite;
      if (m.emissive) {
        if (selectedMats.has(m)) { m.emissive.copy(SELECT); m.emissiveIntensity = 0.55; }
        else if (openMats.has(m)) { m.emissive.copy(openMats.get(m) ? OPEN : SHUT); m.emissiveIntensity = 0.45; }
        else { m.emissive.copy(base.emissive); m.emissiveIntensity = base.emissiveIntensity; }
      }
    }
    cutUniform.value = state.section ? 1 : 0;
  }
  const xrayMat = new THREE.MeshBasicMaterial({ color: SELECT, transparent: true, opacity: 0.28, depthTest: false, depthWrite: false, clippingPlanes: planes });
  function drawXray() {
    for (const m of xray) m.parent.remove(m);
    xray.length = 0;
    const p = state.selected && parts.get(state.selected);
    if (!p) return;
    for (const mesh of p.meshes) {
      const x = new THREE.Mesh(mesh.geometry, xrayMat);
      x.renderOrder = 9;
      x.raycast = () => {}; // only a picture: taps go to the part itself
      mesh.add(x);
      xray.push(x);
    }
  }

  // ------------------------------------------------------------ motion
  function pose(dt) {
    if (state.explodeTo !== state.exploded) {
      const step = dt * 2.2;
      state.exploded = state.explodeTo > state.exploded ? Math.min(state.explodeTo, state.exploded + step) : Math.max(state.explodeTo, state.exploded - step);
    }
    if (state.running) {
      state.time += dt;
      state.phase = (state.phase + dt / STROKE_PERIOD) % 1;
      state.drive += dt * direction(state.time, info.reverse); // runs in, then out: the signed time of the turning parts
    }
    const turn = info.turn || {}, conveyor = info.conveyor || {}, shuttle = info.shuttle || {};
    const e = state.exploded * state.exploded * (3 - 2 * state.exploded);
    const scale = explodeScale();
    const stroke = info.stroke || [0, 0], strokeMoves = new Set(info.strokeMoves || []), spin = new Set(info.spin || []);
    const k = key_ === 'srp' ? rodPumpPhase(state.phase).k : 0;
    for (const p of parts.values()) {
      for (const n of p.nodes) {
        const off = explodeOffset(explodeMoveOf(n.move, p.move), e, scale);
        n.node.position.set(n.base.x + off[0], n.base.y + off[1], n.base.z + off[2]);
        const tr = turn[n.name], cv = conveyor[n.name], sh = shuttle[n.name];
        if (tr) {
          let a = state.drive * tr.rate;
          if (tr.wrap) a = ((a % tr.wrap) + tr.wrap) % tr.wrap; // a run of chain around a sprocket: one pitch, again and again
          n.node.quaternion.setFromAxisAngle(tmpA.set(tr.axis[0], tr.axis[1], tr.axis[2]), a);
        }
        if (cv) {
          const d = (((state.drive * cv.speed) % cv.pitch) + cv.pitch) % cv.pitch;
          n.node.position.x += cv.axis[0] * d; n.node.position.y += cv.axis[1] * d; n.node.position.z += cv.axis[2] * d;
        }
        if (sh) {
          const u = state.time / sh.period;
          const d = sh.profile === 'jar' ? jarStroke(u) * sh.amp : Math.sin(u * Math.PI * 2) * sh.amp;
          n.node.position.x += sh.axis[0] * d; n.node.position.y += sh.axis[1] * d; n.node.position.z += sh.axis[2] * d;
        }
        if (strokeMoves.has(n.name)) n.node.position.y += (stroke[0] + (stroke[1] - stroke[0]) * k) * 0.35; // stroke drawn short: lengths are compressed
        if (spin.has(n.name)) n.node.rotation.y = state.time * SPIN;
      }
    }
    if (key_ === 'srp' && state.running) applyLook(); // the valves change colour with the stroke
  }
  // the ranges of the generator are in metres of the model; the exploded view spreads them more on a long assembly
  const explodeScale = () => 1.6;

  // ------------------------------------------------------------ camera
  /** Camera target and distance that show a box of the model (centre and size in model coordinates). */
  function frameBox(centre, size, margin = 1.15) {
    const v = new THREE.Vector3(...centre).applyMatrix4(pivot.matrixWorld);
    const world = state.lying ? [size[1], size[0], size[2]] : size;
    const h = world[1] * margin, w = Math.max(world[0], world[2]) * margin;
    const dist = Math.max(h / 2 / view.tanV, w / 2 / view.tanH) + Math.max(world[0], world[2]) / 2;
    return { target: [v.x, v.y, v.z], dist: Math.max(0.25, dist) };
  }
  function reset(now = false) {
    const b = info.bounds;
    const size = [b[1][0] - b[0][0], b[1][1] - b[0][1], b[1][2] - b[0][2]];
    const centre = [(b[0][0] + b[1][0]) / 2, (b[0][1] + b[1][1]) / 2, (b[0][2] + b[1][2]) / 2];
    layout();
    const f = frameBox(centre, size, 1.08);
    fit = f;
    Object.assign(goal, { az: 0.35, el: 0.12, dist: f.dist, target: f.target });
    if (now) Object.assign(orbit, { ...goal, target: goal.target.slice() });
  }
  /** Brings a part into view; a long part (casing, tubing) is shown over a part of its length only. */
  function focus(id) {
    const p = parts.get(id);
    if (!p || !p.meshes.length) return;
    const e = state.exploded * state.exploded * (3 - 2 * state.exploded);
    const off = explodeOffset(p.move, e, explodeScale());
    const long = p.size[1] > 2.4;
    const centre = [p.centre[0] + off[0], (long ? p.centre[1] + p.size[1] / 2 - 1.2 : p.centre[1]) + off[1], p.centre[2] + off[2]];
    const f = frameBox(centre, [Math.max(p.size[0], 0.12), Math.min(Math.max(p.size[1], 0.25), 2.4), Math.max(p.size[2], 0.12)], 1.6);
    Object.assign(goal, { dist: Math.min(f.dist, fit ? fit.dist : f.dist), target: f.target });
  }
  /** On a wide screen the long, thin assembly lies down, the wellhead on the left. */
  function layout() {
    const size = new THREE.Vector2();
    renderer.getSize(size);
    const W = Math.max(1, size.x), H = Math.max(1, size.y);
    const R = THREE.MathUtils.clamp(inset.right, 0, W * 0.6), B = THREE.MathUtils.clamp(inset.bottom, 0, H * 0.5), T = THREE.MathUtils.clamp(inset.top, 0, H * 0.3);
    // the picture is a window of a larger one whose centre is the centre of the free part: the model sits beside the panel
    const cx = (W - R) / 2, cy = (T + H - B) / 2;
    const FW = 2 * Math.max(cx, W - cx), FH = 2 * Math.max(cy, H - cy);
    camera.aspect = FW / FH;
    camera.setViewOffset(FW, FH, FW / 2 - cx, FH / 2 - cy, W, H);
    camera.updateProjectionMatrix();
    const t = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    const fw = W - R, fh = Math.max(1, H - B - T);
    view.tanV = (t * fh) / FH;
    view.tanH = (t * camera.aspect * fw) / FW;
    view.free = fw / fh;
    const lying = ASSEMBLIES[key_].lie !== false && view.free > 1.15 && W > H; // a screen held upright keeps the well upright; a vehicle stays on its wheels
    const shape = [W, H, Math.round(R), Math.round(B), Math.round(T)].join();
    if (lying !== state.lying || !pivot.userData.set || shape !== view.shape) {
      view.shape = shape;
      state.lying = lying;
      pivot.rotation.set(0, 0, lying ? Math.PI / 2 : 0);
      pivot.userData.set = true;
      pivot.updateMatrixWorld(true);
      if (fit) reset(true); // a new screen or panel: the whole assembly is framed again
    }
  }

  // ------------------------------------------------------------ input: turn, zoom, move, tap
  const ray = new THREE.Raycaster();
  function pick(nx, ny) {
    if (!model) return null;
    ray.setFromCamera(new THREE.Vector2(nx, ny), camera);
    const inv = pivot.matrixWorld.clone().invert();
    for (const hit of ray.intersectObject(model, true)) {
      const id = hit.object.userData.part;
      if (!id || !hit.object.visible) continue;
      if (hit.object.material.userData.ghost) continue; // a clear part lets the tap through
      if (state.section) {
        const p = hit.point.clone().applyMatrix4(inv);
        if (localCut.distanceToPoint(p) < 0) continue; // the half cut away is not there
      }
      return id;
    }
    return null;
  }
  function rotate(dx, dy) { goal.az -= dx * 0.008; goal.el = THREE.MathUtils.clamp(goal.el + dy * 0.006, -1.45, 1.45); }
  function zoom(f) { goal.dist = THREE.MathUtils.clamp(goal.dist * f, 0.12, fit ? fit.dist * 2.5 : 40); }
  function pan(dx, dy) {
    const s = goal.dist * 0.0016;
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0), up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
    const t = new THREE.Vector3(...goal.target).addScaledVector(right, -dx * s).addScaledVector(up, dy * s);
    goal.target = [t.x, t.y, t.z];
  }

  // ------------------------------------------------------------ drawing
  let clipWas = false;
  function render(dt) {
    if (!model) return false;
    layout();
    pose(dt);
    updateFlows(dt);
    const a = 1 - Math.exp(-dt * 10);
    orbit.az += (goal.az - orbit.az) * a;
    orbit.el += (goal.el - orbit.el) * a;
    orbit.dist += (goal.dist - orbit.dist) * a;
    for (let i = 0; i < 3; i++) orbit.target[i] += (goal.target[i] - orbit.target[i]) * a;
    orbitCamera(orbit, camera.position);
    camera.lookAt(orbit.target[0], orbit.target[1], orbit.target[2]);
    camera.updateMatrixWorld();
    pivot.updateMatrixWorld(true);
    worldCut.copy(localCut).applyMatrix4(pivot.matrixWorld);
    if (!state.section) worldCut.constant = 1e6; // nothing is cut: every point is in front of the plane
    clipWas = renderer.localClippingEnabled;
    renderer.localClippingEnabled = true;
    renderer.setRenderTarget(null);
    renderer.setScissorTest(false);
    const size = new THREE.Vector2();
    renderer.getSize(size);
    renderer.setViewport(0, 0, size.x, size.y);
    renderer.info.reset(); // the counts of this picture alone (the world resets them itself when it draws)
    renderer.render(scene, camera);
    renderer.localClippingEnabled = clipWas;
    return true;
  }

  return {
    open, close, render, reset: () => reset(false), focus, pick, rotate, zoom, pan,
    get parts() { return parts; }, get info() { return info; }, get key() { return key_; }, get state() { return state; }, get orbit() { return orbit; },
    select(id) { state.selected = id && parts.has(id) ? id : null; drawXray(); applyLook(); },
    setInsets(right, bottom, top = 0) { inset.right = right; inset.bottom = bottom; inset.top = top; },
    setSection(on) { state.section = Boolean(on); applyLook(); },
    setCasing(mode) { state.casing = mode; applyLook(); },
    setIsolate(on) { state.isolate = Boolean(on); applyLook(); },
    setExploded(on) { state.explodeTo = on ? 1 : 0; },
    setRunning(on) { state.running = Boolean(on); applyLook(); },
    setFlow(on) { state.flow = Boolean(on); },
    phase() {
      if (key_ === 'srp') return rodPumpPhase(state.phase);
      if (info && info.reverse) return { key: direction(state.time, info.reverse) > 0 ? 'phase.in' : 'phase.out' };
      if (info && key_ === 'sl_tools') return { key: 'phase.jar' };
      return null;
    },
    /** the toolstring or assembly made up: one of ASSEMBLIES[key].variants */
    setVariant(v) {
      const spec = ASSEMBLIES[key_];
      if (!spec.variants || !spec.variants.includes(v)) return;
      state.variant = v;
      hidden = hiddenByVariant(info.variants, v);
      if (state.selected && hidden.has(state.selected)) { state.selected = null; drawXray(); }
      clearFlows();
      buildFlows();
      applyLook();
    },
    /** the parts listed now: those of the toolstring not chosen are left out */
    listed() { return [...parts.keys()].filter((id) => !hidden.has(id)); },
    /** screen position (0..1) of a part, for the label of the selection */
    screenOf(id) {
      const p = parts.get(id);
      if (!p) return null;
      const v = new THREE.Vector3(...p.centre).applyMatrix4(pivot.matrixWorld).project(camera);
      return v.z < 1 ? [(v.x + 1) / 2, (1 - v.y) / 2] : null;
    },
    stats() { return { parts: parts.size, materials: mats.length, flows: flows.map((f) => f.name), calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }; },
  };
}
