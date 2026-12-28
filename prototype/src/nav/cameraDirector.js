// Camera modes for exploring the site (ROADMAP 1b.5 / 1d.1): orbit with smooth flights between
// view points, and walking in first or third person on the navigation grid.
// Presentation only: it reads nothing from the simulation.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createWalker, stepWalker, look, openHeading, WALK } from './walker.js';
import { floorAt, nearestFloor } from './navGrid.js';
import { frameBox } from './picking.js';

export const OVERVIEW = { pos: [68, 46, 82], target: [0, 6, 6] };
export const OVERVIEW_PORTRAIT = { pos: [62, 62, 118], target: [0, 8, 6] };
export const START_WALK = { x: 4, z: 46, yaw: 0.05 };
const REACH = { minX: -120, maxX: 130, minZ: -90, maxZ: 170, minY: -34, maxY: 50 };
/**
 * Where the camera belongs in an environment (1g.1): the two pictures of the whole installation, the
 * place where a walk begins (y: height of the floor there), how far the view may be moved (floor: the
 * lowest target above ground or sea, far: the greatest distance), the shadow box and the height of
 * ground or water under the camera. ceiling: the camera stays below this height (under water);
 * polar: the largest angle from the zenith, more than a right angle where one may look up from below.
 */
/** Rooms with walls and a ceiling, inside: the camera behind somebody who is in there stays in there. filled: high things stand in it, which the camera goes around. The driller's cabin is the same on both rigs. */
export const CABIN_ROOM = { x: [-5.97, -3.53], y: [7.05, 9.69], z: [3.03, 6.17] };
const DOGHOUSE = { x: [-3.92, 3.92], y: [7.03, 9.72], z: [-11.27, -8.83], filled: true };
/** In front of the cabinets of the switch house. */
const SWITCH_HOUSE = { x: [-35.05, -22.95], y: [0.15, 2.84], z: [4.53, 6.25] };
const within = (r, x, y, z, m) => x > r.x[0] + m && x < r.x[1] - m && z > r.z[0] + m && z < r.z[1] - m && y > r.y[0] - 0.1 && y < r.y[1];
export const ONSHORE_PLACE = { rooms: [CABIN_ROOM, DOGHOUSE, SWITCH_HOUSE], overview: OVERVIEW, portrait: OVERVIEW_PORTRAIT, startWalk: START_WALK, reach: REACH, floor: 0, far: 260, shadow: { half: 70, x: 0, y: 0, z: 4 }, heightAt: () => 0 };

const LOW = Math.PI * 0.488; // the camera stays a little above its target
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/**
 * How high the ground behind the walker w is, along (dx, dz) for L metres: on the way down a stair the
 * steps behind the back are higher than the walker, and the camera must stay above them.
 */
export function groundBehind(grid, w, dx, dz, L) {
  let y = w.y, top = w.y;
  for (let d = 0.15; d <= L + 0.3; d += 0.15) {
    const f = floorAt(grid, w.x + dx * d, w.z + dz * d, y);
    if (f === null) break;
    y = f;
    top = Math.max(top, f);
  }
  return top;
}

export function createCameraDirector(camera, canvas, place = ONSHORE_PLACE) {
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.09;
  controls.maxPolarAngle = LOW;
  controls.minDistance = 2.2;
  controls.maxDistance = 260;
  controls.zoomSpeed = 0.9;
  controls.panSpeed = 0.9;
  controls.screenSpacePanning = false;

  let mode = 'orbit';
  let flight = null;
  let grid = null;
  let bodies = null; // people, vehicles and loads that are in the way (./bodies.js)
  let walker = null;
  let third = false, lean = null; // first person: the head of somebody who bends over his work
  const leaning = [0, 0, 0];
  let underground = false;
  let depth = place.reach.minY;
  let armLength = 0;
  const input = { forward: 0, right: 0, run: false };
  const pan = { forward: 0, right: 0, run: false };
  const inset = { x: 0, y: 0, tx: 0, ty: 0, fw: 1, fh: 1 };
  const size = { w: 1, h: 1 };
  let free = null;
  const v = new THREE.Vector3(), q = new THREE.Vector3();
  const baseFov = () => (mode === 'walk' ? (size.w / size.h < 0.8 ? 76 : 64) : size.w / size.h < 0.8 ? 62 : 45);

  function applyLens(force) {
    const fov = baseFov();
    const near = mode === 'walk' ? 0.08 : 0.3;
    const moved = Math.abs(inset.x - inset.tx) > 0.4 || Math.abs(inset.y - inset.ty) > 0.4;
    if (!force && !moved && camera.fov === fov && camera.near === near) return;
    camera.fov = fov;
    camera.near = near;
    camera.aspect = size.w / Math.max(size.h, 1);
    if (Math.abs(inset.x) > 0.5 || Math.abs(inset.y) > 0.5) camera.setViewOffset(size.w, size.h, Math.round(inset.x), Math.round(inset.y), size.w, size.h);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }

  /** Visible angles of the screen area that no panel covers. */
  function freeAngles() {
    const vf = 2 * Math.atan(Math.tan((baseFov() * Math.PI) / 360) * inset.fh);
    const hf = 2 * Math.atan(Math.tan((baseFov() * Math.PI) / 360) * (size.w / size.h) * inset.fw);
    return { vfov: Math.max(0.12, vf), hfov: Math.max(0.12, hf) };
  }

  function flyTo(pose, seconds = 1.5, done = null) {
    const to = { pos: new THREE.Vector3(...pose.pos), target: new THREE.Vector3(...pose.target) };
    if (mode === 'walk') leaveWalk();
    controls.enabled = false;
    if (seconds <= 0) {
      camera.position.copy(to.pos);
      controls.target.copy(to.target);
      flight = null;
      controls.enabled = true;
      controls.update();
      if (done) done();
      return;
    }
    // interpolate around the target (distance, azimuth, elevation), which gives an arc, not a cut through the rig
    const a = new THREE.Spherical().setFromVector3(v.subVectors(camera.position, controls.target));
    const b = new THREE.Spherical().setFromVector3(v.subVectors(to.pos, to.target));
    let dTheta = b.theta - a.theta;
    dTheta = Math.atan2(Math.sin(dTheta), Math.cos(dTheta));
    const travel = controls.target.distanceTo(to.target);
    flight = { a, b, dTheta, from: controls.target.clone(), to, t: 0, T: seconds * (0.75 + Math.min(1, travel / 90) * 0.7), hop: Math.min(26, travel * 0.22), done };
  }

  function enterWalk(at = null) {
    if (!grid) return false;
    flight = null;
    const from = at || { x: controls.target.x, z: controls.target.z, y: 0 };
    let p = nearestFloor(grid, from.x, from.z, from.y || 0, 14, 0.25) || nearestFloor(grid, from.x, from.z, from.y || 0, 14, 0.9);
    let yaw = at && at.yaw !== undefined ? at.yaw : Math.atan2(-(controls.target.x - camera.position.x), -(controls.target.z - camera.position.z));
    if (!p) { const s = place.startWalk; p = nearestFloor(grid, s.x, s.z, s.y || 0, 6); yaw = s.yaw; }
    if (!p) return false;
    if (!(at && at.faceItem)) yaw = openHeading(grid, p[0], p[1], p[2], yaw);
    walker = createWalker(p[0], p[1], p[2], yaw);
    walker.pitch = -0.04;
    mode = 'walk';
    controls.enabled = false;
    armLength = third ? 3.1 : 0;
    applyLens(true);
    return true;
  }

  function leaveWalk() {
    if (mode !== 'walk') return;
    mode = 'orbit';
    input.forward = input.right = 0;
    const f = v.set(-Math.sin(walker.yaw), 0, -Math.cos(walker.yaw));
    controls.target.set(walker.x + f.x * 6, walker.y + 1.2, walker.z + f.z * 6);
    camera.position.set(walker.x - f.x * 9, walker.y + 7, walker.z - f.z * 9);
    controls.enabled = true;
    applyLens(true);
    controls.update();
  }

  /** Room for the camera behind the shoulder: not in a wall, not in a vehicle. */
  const roomFor = (x, y, z) => { const c = api.clearAt(x, y, z) && bodies ? bodies.hit(x, y - 0.2, z, 0.25, 0.4, 'player') : null; return c ? c.body.kind === 'person' : api.clearAt(x, y, z); };

  function update(dt) {
    const k = 1 - Math.exp(-dt * 7);
    if (Math.abs(inset.x - inset.tx) > 0.4 || Math.abs(inset.y - inset.ty) > 0.4) {
      inset.x += (inset.tx - inset.x) * k;
      inset.y += (inset.ty - inset.y) * k;
      if (Math.abs(inset.x - inset.tx) < 0.8) inset.x = inset.tx;
      if (Math.abs(inset.y - inset.ty) < 0.8) inset.y = inset.ty;
      applyLens(true);
    }
    if (mode === 'walk') {
      // on a ladder something else moves the walker (climb.js); without a ride nothing is different
      if (walker.ride) walker.ride.step(input, grid, dt); else stepWalker(walker, input, grid, dt, bodies);
      const cp = Math.cos(walker.pitch);
      const d = v.set(-Math.sin(walker.yaw) * cp, Math.sin(walker.pitch), -Math.cos(walker.yaw) * cp);
      const want = third ? (walker.ride ? walker.ride.arm : 3.1) : 0;
      armLength += (want - armLength) * (1 - Math.exp(-dt * 8));
      const bend = !third && lean;
      for (let i = 0; i < 3; i++) leaning[i] += ((bend ? bend[i] : 0) - leaning[i]) * (1 - Math.exp(-dt * 9));
      camera.position.set(walker.x + leaning[0], walker.eyeY + leaning[1], walker.z + leaning[2]);
      if (armLength > 0.05) {
        // over the shoulder; the arm shortens when it would leave walkable space
        const side = 0.42 * (armLength / 3.1);
        const cx = Math.cos(walker.yaw) * side, cz = -Math.sin(walker.yaw) * side;
        const sx = Math.sin(walker.yaw), sz = Math.cos(walker.yaw);
        const height = (l) => Math.max((walker.ride || !grid ? walker.y : groundBehind(grid, walker, sx, sz, l)) + 0.35, walker.eyeY + 0.25 - d.y * l);
        // between two floors there is no room for a camera in the upper one
        const inFloor = (x, y, z) => !walker.ride && grid && floorAt(grid, x, z, y, 0.3, 0.1) !== null;
        const room = place.rooms.find((r) => within(r, walker.x, walker.y + 0.1, walker.z, 0));
        const at = (l) => [walker.x + cx - d.x * l, room ? Math.min(height(l), room.y[1] - 0.2) : height(l), walker.z + cz - d.z * l];
        let L = armLength;
        for (; L > (room ? 0.35 : 0.7); L -= room ? 0.1 : 0.35) { const p = at(L); if (room ? within(room, ...p, 0.2) && (!room.filled || roomFor(...p)) : roomFor(...p) && !inFloor(...p)) break; }
        camera.position.set(...at(L));
        // with the back to the wall: beside the shoulder, not behind the wall
        if (room) for (const a of ['x', 'z']) camera.position[a] = Math.min(room[a][1] - 0.12, Math.max(room[a][0] + 0.12, camera.position[a]));
      }
      camera.lookAt(q.copy(camera.position).add(d));
      return;
    }
    if (flight) {
      flight.t = Math.min(1, flight.t + dt / flight.T);
      const e = easeInOut(flight.t);
      const s = new THREE.Spherical(
        flight.a.radius + (flight.b.radius - flight.a.radius) * e + Math.sin(Math.PI * e) * flight.hop,
        flight.a.phi + (flight.b.phi - flight.a.phi) * e, flight.a.theta + flight.dTheta * e);
      controls.target.lerpVectors(flight.from, flight.to.target, e);
      camera.position.setFromSpherical(s).add(controls.target);
      if (!underground && !(flight.to.pos.y < place.floor)) camera.position.y = Math.max(camera.position.y, place.heightAt(camera.position.x, camera.position.z) + 1.2);
      camera.lookAt(controls.target);
      if (flight.t >= 1) { const f = flight.done; flight = null; controls.enabled = true; if (f) f(); }
      return;
    }
    if (pan.forward || pan.right) {
      const dist = camera.position.distanceTo(controls.target);
      const sp = Math.min(60, 5 + dist * 0.55) * (pan.run ? 2.2 : 1) * dt;
      v.subVectors(controls.target, camera.position).setY(0).normalize();
      q.set(v.x * pan.forward - v.z * pan.right, 0, v.z * pan.forward + v.x * pan.right).multiplyScalar(sp);
      controls.target.add(q);
      camera.position.add(q);
    }
    const t = controls.target, R = underground ? ONSHORE_PLACE.reach : place.reach;
    const cx = THREE.MathUtils.clamp(t.x, R.minX, R.maxX) - t.x, cy = THREE.MathUtils.clamp(t.y, underground ? depth : place.floor, R.maxY) - t.y, cz = THREE.MathUtils.clamp(t.z, R.minZ, R.maxZ) - t.z;
    if (cx || cy || cz) { t.x += cx; t.y += cy; t.z += cz; camera.position.x += cx; camera.position.y += cy; camera.position.z += cz; }
    controls.update();
    if (!underground) {
      const floor = place.heightAt(camera.position.x, camera.position.z) + 0.9;
      if (camera.position.y < floor) camera.position.y = floor;
      if (place.ceiling !== undefined && camera.position.y > place.ceiling) camera.position.y = place.ceiling;
    }
  }

  const api = {
    controls, input, pan, update, flyTo, enterWalk, leaveWalk,
    /** Replaced by the scene: is there room for the third-person camera here? */
    clearAt: () => true,
    get mode() { return mode; },
    get flying() { return Boolean(flight); },
    get walker() { return walker; },
    get third() { return third; },
    setGrid(g) { grid = g; },
    /** People, vehicles and loads the walker cannot pass through; null: only what is built. */
    setBodies(b) { bodies = b; },
    /** The camera belongs to another environment now. */
    setPlace(p) { place = { ...ONSHORE_PLACE, ...p }; if (!underground) { controls.maxDistance = place.far; controls.maxPolarAngle = place.polar || LOW; } },
    get place() { return place; },
    setThird(on) { third = Boolean(on); },
    /** First person: how far the head is from where it is when one stands upright, [x, y, z] in metres, or null. */
    setLean(d) { lean = d; }, get leaning() { return leaning; },
    /** limits of a stage without a site: { minY, near, far, side: largest angle to the left and right, polar: [least, largest] } */
    setUnderground(on, { minY = ONSHORE_PLACE.reach.minY, near = 2.2, far = 260, side = Infinity, polar = [0, Math.PI * 0.62] } = {}) {
      underground = Boolean(on);
      depth = minY;
      controls.minDistance = on ? near : 2.2;
      controls.maxDistance = on ? far : place.far;
      controls.maxAzimuthAngle = on ? side : Infinity;
      controls.minAzimuthAngle = -controls.maxAzimuthAngle;
      controls.minPolarAngle = on ? polar[0] : 0;
      controls.maxPolarAngle = on ? polar[1] : place.polar || LOW;
    },
    look(dx, dy) { if (mode === 'walk') look(walker, dx, dy); },
    resize(w, h) {
      const first = size.w <= 1;
      size.w = w;
      size.h = h;
      if (free) api.setFreeArea(free, first);
      applyLens(true);
    },
    /** Free screen rectangle in CSS px; the view centre moves to its middle. */
    setFreeArea(r, instant = false) {
      free = r;
      if (size.w <= 1) return; // not drawn yet; resize() applies it
      inset.tx = size.w / 2 - (r.left + r.right) / 2;
      inset.ty = size.h / 2 - (r.top + r.bottom) / 2;
      inset.fw = Math.max(0.25, (r.right - r.left) / size.w);
      inset.fh = Math.max(0.25, (r.bottom - r.top) / size.h);
      if (instant) { inset.x = inset.tx; inset.y = inset.ty; applyLens(true); }
    },
    overview(seconds = 1.8) {
      const o = size.w / size.h < 0.8 ? place.portrait : place.overview;
      // a small free area (driller panel, open sheet) needs more distance
      const k = Math.min(1.45, Math.max(1, 0.72 / Math.max(0.3, Math.min(inset.fw, inset.fh * 1.05))));
      flyTo({ pos: o.pos.map((p, i) => o.target[i] + (p - o.target[i]) * k), target: o.target }, seconds);
    },
    frame(bounds, { blockers = [], dist = null, target = null, seconds = 1.5, elevations, hint = null } = {}) {
      const from = v.subVectors(camera.position, controls.target);
      const azimuth = Math.atan2(from.x, from.z);
      const pose = frameBox(bounds, { ...freeAngles(), azimuth, blockers, dist, target, hint, low: place.floor, ...(elevations ? { elevations } : {}) });
      flyTo(pose, seconds);
      return pose;
    },
    /** A fixed camera, moved back as far as the free part of the screen needs. */
    flyFit(pose, seconds = 1.5) {
      const { vfov, hfov } = freeAngles();
      // with w and h (size of what is to be seen, at the target) the distance follows from the free area
      const far = pose.w ? Math.max(pose.w / 2 / Math.tan(hfov / 2), pose.h / 2 / Math.tan(vfov / 2)) / Math.hypot(...pose.pos.map((p, i) => p - pose.target[i])) : 0;
      const k = far || Math.min(2.2, Math.max(1, Math.tan(0.34) / Math.tan(vfov / 2), Math.tan(0.42) / Math.tan(hfov / 2)));
      flyTo({ pos: pose.pos.map((p, i) => pose.target[i] + (p - pose.target[i]) * k), target: pose.target }, seconds);
    },
    /** Moves the whole view up or down, also during a flight (the view rides with the traveling block). */
    lift(dy) { api.carry(0, dy, 0); },
    /** The same in any direction: the view rides along with the hook of a crane. */
    carry(dx, dy, dz) {
      if (!(dx || dy || dz) || mode === 'walk') return;
      for (const p of [camera.position, controls.target, ...(flight ? [flight.from, flight.to.pos, flight.to.target] : [])]) { p.x += dx; p.y += dy; p.z += dz; }
    },
    zoom(f) {
      if (mode === 'walk') return;
      const off = v.subVectors(camera.position, controls.target);
      const len = THREE.MathUtils.clamp(off.length() * f, controls.minDistance, controls.maxDistance);
      const p = q.copy(controls.target).add(off.setLength(len));
      flyTo({ pos: p.toArray(), target: controls.target.toArray() }, 0.35);
    },
    moveFocus(point) {
      const off = v.subVectors(camera.position, controls.target).multiplyScalar(0.62);
      if (off.length() < 9) off.setLength(9);
      flyTo({ pos: [point[0] + off.x, Math.max(place.floor + 2, point[1] + off.y), point[2] + off.z], target: point }, 1);
    },
    dispose() { controls.dispose(); },
  };
  return api;
}
