// The people on the stage. It shows whom the episode puts somewhere, the one in the corridor and the
// player's own body; what they do comes from people/acting.js, how they move from people/motion.js.
// Places are those of the episode (from the middle of the platform). Fiction, ILLUSTRATIVE (Class C).
import * as THREE from 'three';
import { createBody, createDresser, pictureOf, readPeople } from '../people/model.js';
import { BONES, createMotion, createRig, placeOf, solve, stepMotion } from '../people/motion.js';
import { actOf, actOfPerson, actOfThreat, climbing, lampAxis, lampHand, lampPlace, reaching, turnTo } from '../people/acting.js';
import { add, cross, mul, unit } from '../people/math.js';
import { createShape } from './shapes.js';

/** Up to which distance (m) the near and the middle mesh are drawn. */
const LEVELS = { high: [8, 18], medium: [5, 12], low: [2.6, 8], minimal: [1.6, 4] };
const EYE = 1.68, FAR = 60, CROWD = 8; // m; beyond FAR nobody is drawn

/** Reads the pictures the way the graphics card wants them. */
export async function readPictures(buffers) {
  const out = {};
  for (const [k, buf] of Object.entries(buffers)) out[k] = pictureOf(await createImageBitmap(new Blob([buf], { type: 'image/webp' }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), k === 'colour');
  return out;
}

/** A soft dark spot under a figure: without it people seem to float where no light throws a shadow. */
function createSpots(n) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(0,0,0,.62)'); r.addColorStop(0.45, 'rgba(0,0,0,.34)'); r.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ name: 'Outbreak_Spot', map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), n);
  mesh.name = 'outbreak_spots';
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  const m = new THREE.Matrix4();
  let used = 0;
  return {
    mesh, begin() { used = 0; },
    put(x, y, z, wide, deep, yaw = 0) { if (used < n) mesh.setMatrixAt(used++, m.makeRotationY(yaw).scale(new THREE.Vector3(wide, 1, deep)).setPosition(x, y + 0.012, z)); },
    end() { mesh.count = used; mesh.instanceMatrix.needsUpdate = true; },
  };
}

/** The lamp in the hand, in the rest position of that hand. */
function lampShape(rig) {
  const a = lampAxis(rig.arm[1]), o = lampPlace(rig.of('handR'), rig.arm[1]), p = (d) => add(o, mul(a, d));
  return createShape().tube([p(-0.085), p(-0.08), p(0.04)], [0.013, 0.0165, 0.0165], 0x15181a, { sides: 12 }).tube([p(0.04), p(0.075)], 0.0175, 0xb8481c, { sides: 12 }).tube([p(0.075), p(0.09), p(0.145), p(0.16)], [0.0175, 0.027, 0.03, 0.03], 0x24292c, { sides: 14 })
    .tube([p(0.149), p(0.1615)], 0.025, 0xf4efdc, { sides: 14 }).build();
}
/** A sewn cut across the palm of the left hand. */
function cutShape(rig) {
  const { fingers: f, thumb: t } = rig.arm[0], n = unit(cross(f, t)), o = add(add(rig.of('handL'), mul(f, 0.062)), mul(n, 0.0215)), s = createShape(), p = (u, v, h = 0) => add(add(add(o, mul(t, u)), mul(f, v)), mul(n, h));
  s.tube([p(-0.026, -0.008), p(-0.008, 0.001, 0.0008), p(0.01, 0.004, 0.0008), p(0.026, 0.011)], [0.0012, 0.0026, 0.0026, 0.001], 0x5a1512, { sides: 6 });
  for (let i = 0; i < 6; i++) { const u = -0.02 + i * 0.008, v = -0.005 + i * 0.0026; s.tube([p(u - 0.0012, v - 0.0055, -0.0006), p(u, v, 0.0034), p(u + 0.0012, v + 0.0055, -0.0006)], 0.0007, 0x14181c, { sides: 5 }); }
  return s.build();
}

/**
 * episode.people: who stands where and how (of: with the body of somebody else; afloat: `at` and `yaw` as seen from the middle of the boat); episode.threat.figure: the one in the corridor.
 * looks: how everybody looks; buffer: people.bin; pictures: readPictures(); material: for small things made of shapes.
 */
export function createPeople({ episode, looks, buffer, pictures, material, tier, tierName = 'medium', fx = () => {}, extra = null }) {
  const group = new THREE.Group(), file = readPeople(buffer), torch = { value: 0 }, dresser = createDresser(file, pictures, { torch }), steps = (extra && extra.reach) || LEVELS[tierName] || LEVELS.medium;
  group.name = 'outbreak_people';
  const cast = new Map(), spots = createSpots(66);
  function join(id, { own = false, wear = {}, of = id } = {}) {
    if (cast.has(id)) return cast.get(id);
    const look = { ...looks.find((l) => l.id === of), ...wear }, m = createMotion(createRig(file.jointsOf(of)), { y: -500, seed: cast.size * 0.77 + 0.31 }), body = createBody(dresser, of, look, m, { own });
    fx(body.mesh.material);
    body.mesh.visible = false;
    solve(m);
    group.add(body.mesh);
    const a = { id, m, body, yaw: 0, here: false, act: null, things: [], wears: look.gear || [] };
    cast.set(id, a);
    if (extra) extra.equip(a, file, hang, material); // the player too: gloves and cloth; what is carried stays off the own body
    return a;
  }
  /** Something that moves with one bone; its shape stands in the rest position of the body. */
  function hang(a, bone, geometry, mat = material, levels = 1) {
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.matrixAutoUpdate = false;
    mesh.frustumCulled = false;
    mesh.visible = false;
    group.add(mesh);
    const t = { mesh, at: BONES.indexOf(bone) * 16, levels, on: true };
    a.things.push(t);
    return t;
  }
  for (const f of episode.people) join(f.id, { wear: f.wear, of: f.of });
  for (const id of Object.keys(episode.movers)) join(id);
  for (const f of episode.people) if (f.cut) hang(cast.get(f.id), 'handL', cutShape(cast.get(f.id).m.rig), material, 0);
  // the one in the corridor; with `wear` it looks like somebody who may be on the stage at the same time
  const { figure, wear: borrowed, ill: pale = 1 } = episode.threat, stray = borrowed ? join('stray', { of: figure, wear: borrowed }) : join(figure);
  const neck = stray.m.rig.of('neck');
  const cord = createShape().tube(Array.from({ length: 19 }, (_, i) => { const w = (i / 18) * Math.PI * 1.72 + Math.PI * 0.64; return [neck[0] + Math.cos(w) * 0.098, neck[1] - 0.012 - Math.max(0, Math.sin(w)) * 0.085, neck[2] + 0.012 + Math.sin(w) * (Math.sin(w) > 0 ? 0.128 : 0.098)]; }), 0.0055, 0xd8d2c0, { sides: 6 })
    .tube([[neck[0] + 0.045, neck[1] - 0.09, neck[2] + 0.138], [neck[0] + 0.052, neck[1] - 0.19, neck[2] + 0.158], [neck[0] + 0.04, neck[1] - 0.29, neck[2] + 0.155]], 0.004, 0xd8d2c0, { sides: 6 });
  if (!borrowed) hang(stray, 'chest', cord.build());
  const me = join('player', { own: true }), lamp = hang(me, 'handR', lampShape(me.m.rig), material, 3);
  group.add(spots.mesh);
  let grab = null, sunk = 0, close = 0, squeeze = 1; // in a crowd (more than CROWD people within the middle distance) everybody changes to the simpler mesh earlier
  const joined = new Set(cast.keys());

  const show = (a, on) => { a.here = on; a.body.mesh.visible = on; if (!on) for (const t of a.things) t.mesh.visible = false; };
  const M = new THREE.Matrix4();
  function draw(a, eye, own = false, limit = FAR) {
    const { m, body } = a, d = Math.hypot(m.x - eye[0], m.y + 1 - eye[1], m.z - eye[2]);
    if (d > limit) { show(a, false); return; }
    // a little slack, so that nobody flickers between two meshes at the border
    const lv = body.level < 3 ? body.level : 0, up = squeeze * steps[0] * (lv > 0 ? 0.92 : 1.05), far = squeeze * steps[1] * (lv > 1 ? 0.92 : 1.05);
    if (d < steps[1]) close += 1;
    body.show(own ? 3 : d < up ? 0 : d < far ? 1 : 2);
    solve(m);
    body.place();
    for (const t of a.things) {
      t.mesh.visible = t.on && a.here && (own ? t.levels === 3 : body.level <= Math.min(t.levels, 2));
      if (t.mesh.visible) { t.mesh.matrix.fromArray(m.bones, t.at).premultiply(M.makeTranslation(m.x, m.y, m.z)); t.mesh.matrixWorldNeedsUpdate = true; }
    }
    if (m.rest) return;
    const [hx, , hz] = placeOf(m, 'hips');
    spots.put(hx, m.y, hz, 0.78, 0.62, m.yaw);
    for (const f of m.feet) { const k = Math.max(0.4, 1 - (f.lift || 0) * 4); spots.put(f.x + Math.sin(f.yaw) * 0.06, f.y, f.z + Math.cos(f.yaw) * 0.06, 0.2 * k, 0.4 * k, f.yaw); }
  }

  /** Somebody on the boat: the deck takes them along, they do not walk. */
  const aboard = (e, { position: p, rotation: { y: r } }) => ({ ...e, at: [p.x + e.at[0] * Math.cos(r) + e.at[2] * Math.sin(r), p.y + e.at[1], p.z - e.at[0] * Math.sin(r) + e.at[2] * Math.cos(r)], yaw: e.yaw + r });
  const carry = (m, to) => { const x = to[0] - m.x, z = to[2] - m.z; for (const q of [m, ...m.feet, ...m.feet.map((f) => f.from)]) if (q) { q.x += x; q.z += z; } };
  /** Somebody so far away that nobody sees them costs nothing. */
  const reaches = (at, eye) => Math.hypot(at[0] - eye[0], at[1] + 1 - eye[1], at[2] - eye[2]) < FAR;

  return {
    group, torch, spots,
    /** For checks: who is on the stage and what they do. */
    get cast() { return [...cast.values()].filter((a) => a.here).map((a) => ({ id: a.id, level: a.body.level, triangles: a.body.triangles[a.body.level], at: [a.m.x, a.m.y, a.m.z], yaw: a.m.yaw, pose: a.act && a.act.pose, talk: Boolean(a.act && a.act.talk) })); },
    /** How far the player's eyes are lower than standing (m). */
    get sunk() { return sunk; },
    /** The points of somebody who lies or stands in their place, for things that rest on them. */
    pointsOf(id) {
      const q = episode.movers[id], f = episode.people.find((p) => p.id === id) || { ...q, ...q.modes[q.start] }, a = cast.get(id), act = actOf(f);
      for (let i = 0; i < 60; i++) stepMotion(a.m, 0.05, { ...act, x: f.at[0], y: f.at[1], z: f.at[2] });
      solve(a.m);
      return a.body.points();
    },
    /** Another story in the same place, with people from the same crew. */
    play(ep) {
      const more = [...ep.people.map((f) => f.id), ...Object.keys(ep.movers)].find((id) => !joined.has(id));
      if (more) throw new Error('nobody has made a figure of ' + more);
      episode = ep;
      for (const a of cast.values()) show(a, false);
    },
    /** The left hand of the player goes to something for a moment. at: place in the episode. */
    touch(at, seconds = 0.6) { grab = { at, left: seconds }; },
    /**
     * Once per picture. state: of the rules; here(f): is this entry on the stage now; eye: the player's eyes; talk: { id, node, by }.
     * player: { x, y, z, yaw, pitch, ride, limbs, run, quiet, third, view: { at, dir, up, side } } or null.
     * zone: the one that is on the screen; watched: through a camera, which nobody looks at.
     */
    update(dt, { state, zone = state.zone, watched = false, here, eye, talk, player, handle, move, boat = null }) {
      spots.begin();
      squeeze = close > CROWD ? Math.max(0.6, CROWD / close) : 1;
      close = 0;
      const seen = new Set(), looks = watched ? null : eye;
      for (const [id, def] of Object.entries(episode.movers)) {
        const p = state.people[id], a = cast.get(id);
        if (p.zone !== zone || def.modes[p.mode].gone) continue;
        seen.add(id);
        const act = (a.act = actOfPerson(id, def, p, { talk, eye: looks }));
        if (!a.here || Math.hypot(a.m.x - p.at[0], a.m.z - p.at[2]) > 2) { a.yaw = act.yaw; show(a, true); }
        a.yaw = turnTo(a.yaw, act.yaw, dt, p.go ? 6 : 3.2);
        if (!reaches(p.at, eye)) { show(a, false); continue; }
        stepMotion(a.m, dt, { ...act, x: p.at[0], y: p.at[1], z: p.at[2], yaw: a.yaw, quick: p.go ? 8 : undefined });
        a.body.ill(0);
        draw(a, eye);
      }
      for (const e of episode.people) {
        if (seen.has(e.id) || !here(e) || (e.afloat && !(boat && boat.visible))) continue;
        const a = cast.get(e.id), f = e.afloat ? aboard(e, boat) : e;
        if (e.afloat) carry(a.m, f.at);
        seen.add(f.id);
        const act = (a.act = actOf(f, { talk, eye: looks }));
        if (!a.here || Math.hypot(a.m.x - f.at[0], a.m.z - f.at[2]) > 0.5) { a.yaw = act.yaw; show(a, true); }
        a.yaw = turnTo(a.yaw, act.yaw, dt);
        stepMotion(a.m, dt, { ...act, x: f.at[0], y: f.at[1], z: f.at[2], yaw: a.yaw });
        a.body.ill(f.ill || 0);
        draw(a, eye, false, f.afloat ? 2 * FAR : FAR); // on a vessel out at sea one still sees that somebody stands there
      }
      const t = state.threat, there = t.mode !== 'away' && zone === episode.threat.zone;
      if (there) {
        seen.add(stray.id);
        const act = (stray.act = actOfThreat(t, { eye: state.hidden ? null : looks, handle }));
        if (!stray.here) show(stray, true);
        stepMotion(stray.m, dt, { ...act, x: t.x, y: episode.plan.floor.y, z: t.z });
        stray.body.ill(pale);
        draw(stray, eye);
      }
      // the player: the own body from inside, the whole figure from behind
      sunk += ((player && !player.ride && player.quiet ? 0.3 : 0) - sunk) * (1 - Math.exp(-dt * 7));
      if (grab && (grab.left -= dt) <= 0) grab = null;
      if (player && !(state.hidden && !player.third)) {
        seen.add(me.id);
        if (!me.here) show(me, true);
        const { view, ride } = player, first = !player.third, back = first ? 0.15 + 0.16 * Math.max(0, -player.pitch) + (player.run ? 0.1 : 0) + sunk * 0.55 : 0, yaw = (ride ? ride.body : player.yaw) + Math.PI;
        const x = player.x - Math.sin(yaw) * back * (ride ? 0.3 : 1), z = player.z - Math.cos(yaw) * back * (ride ? 0.3 : 1);
        const want = { x, y: player.y, z, yaw, pose: state.hidden ? 'hide' : player.quiet && !ride ? 'sneak' : state.torch.on && !ride ? 'torch' : 'idle', look: first ? null : add(view.at, mul(view.dir, 6)), quick: 7, hands: [null, null] };
        if (ride) { const c = climbing(player.limbs, ride.ladder, ride.grip, move); want.hands = c.hands; want.x += c.lean[0]; want.z += c.lean[2]; if (ride.phase === 'climb') want.feet = c.feet; } else {
          if (state.torch.on && first) want.hands[1] = lampHand(add(add(add(view.at, mul(view.side, view.wide)), mul(view.up, -0.235)), mul(view.dir, 0.4)), view.dir, view.up);
          if (grab) { const s = placeOf(me.m, 'upperL'); want.hands[0] = reaching(s, grab.at); }
        }
        me.act = { pose: want.pose };
        lamp.on = state.torch.on && !ride;
        stepMotion(me.m, dt, want);
        draw(me, eye, first);
      }
      for (const a of cast.values()) if (a.here && !seen.has(a.id)) show(a, false);
      spots.end();
    },
    /** Where the lamp of the player's figure is (third person). */
    lampAt() { return placeOf(me.m, 'handR'); },
    dispose() { for (const a of cast.values()) { a.body.dispose(); for (const t of a.things) t.mesh.geometry.dispose(); } spots.mesh.material.map.dispose(); spots.mesh.material.dispose(); spots.mesh.dispose(); spots.mesh.geometry.dispose(); dresser.dispose(); },
  };
}
