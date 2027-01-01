// The rooms on the stage: takes the finished arrays of place/build.js, draws the surfaces, unpacks the light and
// shows only the rooms that can be seen from where the camera is. It follows the state, it decides nothing.
import * as THREE from 'three';
import { buildLater, buildPlace, printOf } from '../place/build.js';
import { LAYERS } from '../place/mesh.js';
import { patchAir, patchRoom } from '../place/shader.js';
import { SURFACES, SURFACE_FRAGMENT, SURFACE_VERTEX } from '../place/surfaces.js';
import { grids } from '../place/volume.js';
import { createScreens } from './screens.js';

const GRAIN = { high: 512, medium: 512, low: 256, minimal: 64 };
/** Strength of the lamps by kind and their colours (linear): white tubes in the corridor, warmer ones in the rooms, amber with own supply. */
const POWER = [62, 70, 300], COLOUR = [[0.93, 1.0, 0.95], [1.0, 0.93, 0.8], [1.0, 0.5, 0.2]];

/** Light through an open door counts a little more: the eye gets used to a dark room, a picture does not. */
const SPILL = 1.8;

/** Reads place_air.bin. */
export function readAir(buffer) {
  const n = new DataView(buffer).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, n)));
  return { ...head, data: new Uint8Array(buffer, 4 + n) };
}

/** light: picture of tools/place/bake.py (ImageBitmap), air: readAir(). fx(material): what every material of the simulator gets. */
export function createPlace({ renderer, episode, content, light, air, tierName, origin, fx }) {
  const { floor } = episode.plan, { ROOMS, LAMPS, LATER, HALLS } = content, doors = episode.doors.filter((d) => d.zone === 'quarters'), n = ROOMS.length;
  const group = new THREE.Group(), fine = tierName !== 'minimal', made = buildPlace(ROOMS, doors, floor), grid = grids(ROOMS, floor);
  group.name = 'outbreak_place';
  const deck = ROOMS.map((r) => r.zone === 'deck'), floorOf = (r) => r.floor || floor;
  /** The room of a lamp: by its name, or by where it hangs. */
  const roomOf = (l) => ROOMS.find((r) => (typeof l[3] === 'string' ? r.id === l[3] : !r.floor && l[0] >= r.x[0] - 0.01 && l[0] <= r.x[1] + 0.01 && l[1] >= r.z[0] - 0.01 && l[1] <= r.z[1] + 0.01)), topOf = (l) => { const f = floorOf(roomOf(l)); return f.y + f.height; };
  const hall = ROOMS.map((r) => (HALLS.includes(r.id) ? 1 : 0)), index = Object.fromEntries(ROOMS.map((r, i) => [r.id, i]));

  // ---- pictures
  const plain = { depthBuffer: false, stencilBuffer: false, colorSpace: THREE.NoColorSpace };
  const surface = new THREE.WebGLArrayRenderTarget(GRAIN[tierName], GRAIN[tierName], SURFACES.length, plain);
  Object.assign(surface.texture, { minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: tierName === 'high' ? 8 : tierName === 'medium' ? 4 : 1 }); // three.js makes this picture without the options
  const lit = new THREE.WebGLRenderTarget(air.map[0], air.map[1], { ...plain, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const sheet = new THREE.Texture(light);
  Object.assign(sheet, { flipY: false, generateMipmaps: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, needsUpdate: true });
  const brush = new THREE.ShaderMaterial({ vertexShader: SURFACE_VERTEX, fragmentShader: SURFACE_FRAGMENT, uniforms: { uLayer: { value: 0 }, uSize: { value: 1 } }, depthTest: false, depthWrite: false });
  // the four kinds of light lie side by side in one grey picture; here they become the four colours of one
  const sort = new THREE.ShaderMaterial({ vertexShader: SURFACE_VERTEX, fragmentShader: 'varying vec2 vAt; uniform sampler2D uSheet; void main() { vec2 a = vAt * 0.5; gl_FragColor = vec4(texture2D(uSheet, a).r, texture2D(uSheet, a + vec2(0.5, 0.0)).r, texture2D(uSheet, a + vec2(0.0, 0.5)).r, texture2D(uSheet, a + 0.5).r); }', uniforms: { uSheet: { value: sheet } }, depthTest: false, depthWrite: false });
  const easel = new THREE.Scene(), canvas = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), brush), none = new THREE.Camera();
  canvas.frustumCulled = false;
  easel.add(canvas);
  /** Draws the pictures that live only on the graphics card: at the start and after the card lost everything. */
  function paint() {
    const old = renderer.getRenderTarget(), tone = renderer.toneMapping, auto = renderer.shadowMap.autoUpdate;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.shadowMap.autoUpdate = false;
    canvas.material = brush;
    SURFACES.forEach((name, i) => { brush.uniforms.uLayer.value = i; brush.uniforms.uSize.value = LAYERS[name]; surface.texture.generateMipmaps = i === SURFACES.length - 1; renderer.setRenderTarget(surface, i); renderer.render(easel, none); });
    canvas.material = sort;
    renderer.setRenderTarget(lit);
    renderer.render(easel, none);
    renderer.setRenderTarget(old);
    renderer.toneMapping = tone;
    renderer.shadowMap.autoUpdate = auto;
  }
  const volume = new THREE.Data3DTexture(air.data, ...air.size);
  Object.assign(volume, { format: THREE.RGBAFormat, type: THREE.UnsignedByteType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, unpackAlignment: 1, needsUpdate: true });
  // the ceiling lamps from below, for the reflections; rooms with a floor of their own lie in the right half, one behind the other
  const [X0, Z0] = [floor.x[0], floor.z[0]], Z1 = floor.z[1], X1 = X0 + 2 * (floor.x[1] - X0), shift = ROOMS.map(() => new THREE.Vector2());
  let row = Z0 + 0.7;
  ROOMS.forEach((r, i) => { if (r.floor) { shift[i].set(floor.x[1] + 0.7 - r.x[0], row - r.z[0]); row += r.z[1] - r.z[0] + 1.4; } });
  const LW = 512, LH = 512, tubes = new Uint8Array(LW * LH * 4);
  [LAMPS.hall, LAMPS.rooms].forEach((list, k) => { for (const l of list) { const s = shift[ROOMS.indexOf(roomOf(l))], x = l[0] + s.x, z = l[1] + s.y; for (let j = Math.floor(((z - 0.7 - Z0) / (Z1 - Z0)) * LH); j <= ((z + 0.7 - Z0) / (Z1 - Z0)) * LH; j++) for (let i = Math.floor(((x - 0.1 - X0) / (X1 - X0)) * LW); i <= ((x + 0.1 - X0) / (X1 - X0)) * LW; i++) tubes[(j * LW + i) * 4 + k] = 255; } });
  const lampMap = new THREE.DataTexture(tubes, LW, LH, THREE.RGBAFormat);
  Object.assign(lampMap, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, needsUpdate: true });
  // for every room along z: r how far its doors are open, g wet floor, b dirt
  const SW = 32, states = new Uint8Array(SW * n * 4), stateMap = new THREE.DataTexture(states, SW, n, THREE.RGBAFormat);
  Object.assign(stateMap, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, needsUpdate: true });
  ROOMS.forEach((r, i) => { for (let k = 0; k < SW; k++) { states[(i * SW + k) * 4 + 1] = Math.round((r.style.wet || 0) * 255); states[(i * SW + k) * 4 + 2] = Math.round((r.style.dirt === undefined ? 0.5 : r.style.dirt) * 255); } });

  const V3 = (k) => Array.from({ length: k }, () => new THREE.Vector3());
  const common = {
    uAir: { value: volume }, uAirSize: { value: new THREE.Vector3(1 / air.size[0], 1 / air.size[1], 1 / air.size[2]) }, uGridY: { value: grid.map((g) => new THREE.Vector2(g.y0, 1 / g.dy)) },
    uGridA: { value: grid.map((g) => new THREE.Vector4(g.at, g.row, g.nx, g.nz)) }, uGridB: { value: grid.map((g) => new THREE.Vector4(g.x0, g.z0, 1 / g.dx, 1 / g.dz)) },
    uRoom: { value: ROOMS.map((r) => new THREE.Vector4(r.x[0], r.x[1], r.z[0], r.z[1])) }, uHall: { value: hall }, uAirGlow: { value: V3(5) }, uStates: { value: stateMap },
    uOrigin: { value: new THREE.Vector3(...origin) }, uInside: { value: 0 },
  };
  const trails = LATER.flatMap((l) => (l.trails || []).map((t) => ({ t, when: l.when })));
  const own = {
    uTrail: { value: trails.map(({ t }) => new THREE.Vector4(...t)) }, uTrailOn: { value: trails.map(() => 0) },
    ...common, uSurface: { value: surface.texture }, uLight: { value: lit.texture }, uLamps: { value: lampMap }, uGlow: { value: V3(5) }, uLampGlow: { value: V3(3) },
    uFloor: { value: ROOMS.map((r) => new THREE.Vector2(floorOf(r).y, floorOf(r).y + floorOf(r).height - 0.05)) }, uShift: { value: shift }, uSky: { value: 1 }, uMess: { value: 0 }, uField: { value: new THREE.Vector4(X0, Z0, 1 / (X1 - X0), 1 / (Z1 - Z0)) },
  };
  /** Adds the light of the rooms to a material that already has the additions of the simulator. */
  function patch(material, uniforms, code, options, key) {
    const before = material.onBeforeCompile, old = material.customProgramCacheKey.bind(material);
    material.onBeforeCompile = (shader, r) => { before.call(material, shader, r); Object.assign(shader.uniforms, uniforms); code(shader, options); };
    material.customProgramCacheKey = () => old() + key;
    material.needsUpdate = true;
  }
  const lightUp = (material) => { if (material.userData.air || !material.isMeshStandardMaterial) return; material.userData.air = true; patch(material, common, patchAir, { rooms: n }, '|air'); };

  const material = new THREE.MeshStandardMaterial({ name: 'Outbreak_Room', roughness: 1, metalness: 0 });
  Object.assign(material.userData, { noGrowth: true, air: true }); // it has the light of the air already
  fx(material);
  patch(material, { ...own, fxNight: { value: 0 } }, patchRoom, { rooms: n, fine, trails: trails.length, lights: THREE.ShaderChunk.lights_fragment_begin }, fine ? '|room|fine' : '|room'); // fxNight: the floodlights of the decks do not reach in here

  // ---- meshes, 36 bytes a point
  function meshOf(r, name, of = material) {
    const g = new THREE.BufferGeometry(), points = r.pos.length / 3, nor = new Int8Array(points * 4), tone = new Uint8Array(points * 4), info = new Uint8Array(points * 4), at = new Uint16Array(points * 2).fill(65535);
    for (let i = 0; i < points; i++) {
      for (let k = 0; k < 3; k++) { nor[i * 4 + k] = Math.round(r.nor[i * 3 + k] * 127); tone[i * 4 + k] = Math.round(r.col[i * 3 + k] * 255); }
      info[i * 4] = r.info[i * 2]; info[i * 4 + 1] = r.info[i * 2 + 1]; if (r.sway) info[i * 4 + 2] = Math.round(Math.min(1, r.sway[i]) * 255);
      if (r.at && r.at[i * 2] >= 0) { at[i * 2] = Math.round((r.at[i * 2] / air.map[0]) * 65535); at[i * 2 + 1] = Math.round((r.at[i * 2 + 1] / air.map[1]) * 65535); }
    }
    g.setAttribute('position', new THREE.BufferAttribute(r.pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
    g.setAttribute('aTone', new THREE.BufferAttribute(tone, 4, true));
    g.setAttribute('aTile', new THREE.BufferAttribute(r.uv, 2));
    g.setAttribute('aMap', new THREE.BufferAttribute(at, 2, true));
    g.setAttribute('aInfo', new THREE.BufferAttribute(info, 4));
    g.setIndex(new THREE.BufferAttribute(points > 65535 ? r.index : Uint16Array.from(r.index), 1));
    g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, of);
    mesh.name = name;
    return mesh;
  }
  const add = (mesh) => { group.add(mesh); return mesh; };
  const rooms = made.rooms.map((r) => add(meshOf(r, 'room_' + r.id)));
  const { screens } = createScreens(made.rooms.flatMap((r) => r.glow), 'outbreak_screens');
  group.add(screens);
  const later = LATER.flatMap((l) => buildLater(ROOMS, l.rooms, floor).map((r) => ({ mesh: add(meshOf(r, 'later_' + l.id + '_' + r.id)), room: index[r.id], when: l.when, on: false })));

  // ---- lamps
  const glowOf = (list, shape) => { const geo = shape(list), m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ name: 'Outbreak_Lamp' })); m.name = 'lamps'; group.add(m); return m.material.color; };
  const strips = (list) => boxes(list.map((l) => { const [x, z] = l, top = topOf(l); return [[x - 0.115, top - 0.045, z - 0.695], [x + 0.115, top - 0.03, z + 0.695]]; }));
  const small = (list) => boxes(list.map((l) => { const [x, z, side] = l, top = topOf(l) - 0.14, [dx, dz] = side[0] === 'x' ? [0.045, 0.13] : [0.13, 0.045], s = side[1] === '-' ? 1 : -1, cx = side[0] === 'x' ? x + s * 0.1 : x, cz = side[0] === 'z' ? z + s * 0.13 : z; return [[cx - dx, top - 0.09, cz - dz], [cx + dx, top, cz + dz]]; }));
  const shine = [glowOf(LAMPS.hall, strips), glowOf(LAMPS.rooms, strips), glowOf(LAMPS.emergency, small)];
  /** strength 0..1 of the three kinds */
  const now = [0, 0, 0], want = [1, 1, 1];
  function glow() {
    COLOUR.forEach((c, k) => {
      const s = now[k];
      for (const [list, scale] of [[own.uGlow, air.scale], [common.uAirGlow, air.air]]) {
        list.value[k].fromArray(c).multiplyScalar(s * POWER[k] * scale[k]);
        if (k < 2) list.value[3 + k].fromArray(c).multiplyScalar(s * POWER[k] * scale[3] * SPILL);
      }
      own.uLampGlow.value[k].fromArray(c).multiplyScalar(s * POWER[k]);
      shine[k].fromArray(c).multiplyScalar(0.012 + s * (k === 2 ? 2.2 : 2.6));
    });
  }

  // ---- doors: light that falls through, rooms that can be seen
  const span = doors.map((d) => ({ id: d.id, rooms: d.rooms.map((r) => index[r]), z: d.at[1]})), last = span.map(() => -1);
  /** openness(id) -> 0..1 */
  function spill(openness) {
    let changed = false;
    span.forEach((d, i) => { const v = openness(d.id); if (v !== last[i]) { last[i] = v; changed = true; } });
    if (!changed) return;
    ROOMS.forEach((r, i) => {
      const mine = span.map((d, k) => [d, last[k]]).filter(([d]) => d.rooms.includes(i) && d.rooms.some((q) => hall[q]) && !(hall[i] && d.rooms.every((q) => hall[q])));
      for (let k = 0; k < SW; k++) {
        const z = r.z[0] + ((k + 0.5) / SW) * (r.z[1] - r.z[0]);
        let a = 0, b = 1e-6;
        for (const [d, v] of mine) { const w = Math.exp(-((z - d.z) ** 2) / 1.6); a += w * v; b += w; }
        states[(i * SW + k) * 4] = Math.round((a / b) * 255);
      }
    });
    stateMap.needsUpdate = true;
  }
  const seen = new Set();
  let within = false;
  function see(at) {
    if (!within) {
      // out on deck only the rooms there, as long as they are near
      seen.clear();
      ROOMS.forEach((r, i) => { const f = floorOf(r); if (deck[i] && Math.abs(at[1] - f.y - 1.7) < 3.4 && Math.hypot(Math.max(r.x[0] - at[0], 0, at[0] - r.x[1]), Math.max(r.z[0] - at[2], 0, at[2] - r.z[1])) < (r.far || 24)) seen.add(i); });
      rooms.forEach((m, i) => { m.visible = seen.has(i); });
      screens.visible = seen.size > 0;
      for (const l of later) l.mesh.visible = false;
      return;
    }
    let r = ROOMS.findIndex((q) => !q.floor && at[0] >= q.x[0] && at[0] < q.x[1] && at[2] >= q.z[0] && at[2] < q.z[1]);
    if (r < 0) r = index[HALLS[0]];
    seen.clear();
    const go = (i) => {
      if (seen.has(i)) return;
      seen.add(i);
      if (hall[i]) hall.forEach((h, k) => { if (h) go(k); });
      span.forEach((d, k) => { if (d.rooms.includes(i) && last[k] > 0) for (const q of d.rooms) go(q); });
    };
    go(r);
    rooms.forEach((m, i) => { m.visible = seen.has(i); });
    for (const l of later) l.mesh.visible = l.on && seen.has(l.room);
    screens.visible = false;
  }
  let clock = 0, dirty = true;
  const taken = new Map();
  renderer.domElement.addEventListener('webglcontextrestored', restored);
  function restored() { setTimeout(paint, 0); }
  return {
    group, material, lightUp, paint, print: printOf(made), rooms, seen, meshOf, surface: surface.texture,
    /** Boxes of what stands in the rooms on deck. */
    solids: made.rooms.flatMap((r) => r.solids),
    get triangles() { return rooms.reduce((s, m) => s + (m.visible ? m.geometry.index.count / 3 : 0), 0); },
    /** mode: 'all' | 'hall' | 'none' (only the lamps with their own supply) | 'off' | 'deck' (the rooms out there have power) */
    light(mode) { want[0] = mode === 'all' || mode === 'hall' ? 1 : 0; want[1] = mode === 'all' || mode === 'deck' ? 1 : 0; want[2] = mode === 'off' || mode === 'deck' ? 0 : 1; dirty = true; },
    /** on: the player is in the quarters; otherwise out on deck. */
    inside(on) { within = on; common.uInside.value = own.uSky.value = on ? 1 : 0; },
    /** flags: of the rules; how much the place has suffered 0..1 */
    follow(flags, mess) { for (const l of later) l.on = Boolean(flags[l.when]); own.uMess.value = mess; trails.forEach(({ when }, i) => { own.uTrailOn.value[i] = flags[when] ? 1 : 0; }); },
    /** What has been carried away, for the checks. */
    get gone() { return [...taken].filter(([, t]) => t.gone).map(([k]) => k); },
    /** A thing of a room that somebody carries away: every face within a hand of `at` goes, or comes back. */
    take({ room, at }, gone) {
      const key = room + at, i0 = index[room], faces = rooms[i0].geometry.index;
      if (!taken.has(key)) {
        const p = rooms[i0].geometry.attributes.position.array, near = (i) => Math.abs(p[i * 3] - at[0]) < 0.16 && Math.abs(p[i * 3 + 2] - at[2]) < 0.16 && p[i * 3 + 1] > at[1] - 0.01 && p[i * 3 + 1] < at[1] + 0.62, list = [];
        for (let i = 0; i < faces.count; i += 3) { const f = [0, 1, 2].map((k) => faces.getX(i + k)); if (f.every(near)) list.push([i, f]); }
        taken.set(key, { list, gone: false });
      }
      const t = taken.get(key);
      if (t.gone === gone) return;
      t.gone = gone;
      for (const [i, f] of t.list) f.forEach((v, k) => faces.setX(i + k, gone ? 0 : v));
      faces.needsUpdate = true;
    },
    /** eye: camera from the middle of the platform. calm: no flicker. dt 0: the lamps are there at once */
    update(dt, { eye, openness, calm }) {
      clock += dt;
      if (!dt) for (let k = 0; k < 3; k++) if (now[k] !== want[k]) { now[k] = want[k]; dirty = true; }
      spill(openness);
      see(eye);
      let moving = dirty;
      dirty = false;
      for (let k = 0; k < 3; k++) {
        // tubes start with a few flashes and go out at once
        const d = want[k] - now[k];
        if (Math.abs(d) < 0.004) { if (now[k] !== want[k]) { now[k] = want[k]; moving = true; } continue; }
        now[k] = d < 0 ? Math.max(want[k], now[k] - dt * 7) : Math.min(want[k], now[k] + dt * (calm ? 1.2 : Math.sin(clock * 37 + k) * Math.sin(clock * 13.7) > 0.1 ? 3.5 : -1.2));
        now[k] = Math.max(0, now[k]);
        moving = true;
      }
      if (moving) glow();
    },
    now(k) { return now[k]; },
    /** Everything at once, for the first drawing on the graphics card. */
    show() { for (const m of [...rooms, ...later.map((l) => l.mesh), screens]) m.visible = true; },
    dispose() {
      renderer.domElement.removeEventListener('webglcontextrestored', restored);
      for (const t of [surface, lit, sheet, volume, lampMap, stateMap, brush, sort, canvas.geometry]) t.dispose();
      if (light.close) light.close();
    },
  };
}

/** Plain boxes without colours, for things that shine. */
function boxes(list) {
  const pos = [], index = [];
  for (const [a, b] of list) {
    const k = pos.length / 3;
    for (let i = 0; i < 8; i++) pos.push(i & 1 ? b[0] : a[0], i & 2 ? b[1] : a[1], i & 4 ? b[2] : a[2]);
    for (const f of [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]]) index.push(k + f[0], k + f[1], k + f[2], k + f[0], k + f[2], k + f[3]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeBoundingSphere();
  return g;
}
