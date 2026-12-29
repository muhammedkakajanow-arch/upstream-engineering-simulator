// The people around the camera, drawn as bodies with a skeleton (ROADMAP 1h.5). ../scene/crew.js keeps the list,
// the rounds and the simple figures; it asks here which of its people get a real body for this picture.
//   const kit = await createKit(buffers);        // one for all crews of an environment
//   await giveBodies(kit, crew, { ... });        // from then on crew.update() draws them
import * as THREE from 'three';
import LOOKS from './looks.json';
import { BONES, createMotion, createRig, placeOf, solve, stepMotion } from './motion.js';
import { createBody, createDresser, pictureOf, readPeople } from './model.js';
import { TOOLS, actOf, placed, turnTo } from './acts.js';
import { toolShape } from './tools.js';

const unpack = async (buf) => new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer();
const picture = async (buf, colour) => pictureOf(await createImageBitmap(new Blob([buf], { type: 'image/webp' }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), colour);

/** What all figures share: one mesh, three pictures. The bytes of the files PEOPLE of ../core/loadPlan.js. */
export async function createKit([mesh, colour, relief, masks]) {
  const file = readPeople(await unpack(mesh)), pictures = { colour: await picture(colour, true), relief: await picture(relief, false), masks: await picture(masks, false) };
  const dresser = createDresser(file, pictures);
  return { file, dresser, pictures: Object.values(pictures), dispose: () => dresser.dispose() };
}

/**
 * Bodies for a crew of ../scene/crew.js. shell: compile(), renderer, tier; left(): the visitor has gone elsewhere.
 * Until everything is on the graphics card the simple figures stay. Returns the crowd, or null when nobody needs it any more.
 */
export async function giveBodies(kit, crew, looks, { shell, fx, ground = null, left = () => false }) {
  const { tier, renderer, compile, yieldNow } = shell;
  const crowd = createCrowd(kit, { people: crew.people, looks, limit: tier.people, shadows: tier.shadows !== 'off', fx, ground });
  await crowd.build(yieldNow, left);
  for (const t of kit.pictures) if (!left()) { renderer.initTexture(t); await yieldNow(); }
  if (!left()) await compile(crowd.group);
  if (left()) { crowd.dispose(); return null; }
  crew.bodies = crowd;
  return crowd;
}

/**
 * The people that get a body: the nearest ones, never more than `n`, none beyond `reach`. Whoever has one keeps it
 * a little longer, so that nobody changes back and forth. at: distances; had: Set of those who have one now. Pure.
 */
export function chooseBodies(at, n, reach, had = new Set()) {
  return at.map((d, i) => ({ i, d: had.has(i) ? d * 0.92 - 0.3 : d })).filter((x) => x.d < reach).sort((a, b) => a.d - b.d).slice(0, Math.max(0, n)).map((x) => x.i);
}
/** Detail of a body from its distance: 0 near, 1 further away, 2 far; `now` stays a little longer. Pure. */
export function levelFor(d, [near, middle], now = 0) {
  return d < near * (now > 0 ? 0.92 : 1.05) ? 0 : d < middle * (now > 1 ? 0.92 : 1.05) ? 1 : 2;
}

/** A soft dark spot under a figure: without it people seem to float where no light throws a shadow. */
function createSpots(n) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(0,0,0,.55)'); r.addColorStop(0.45, 'rgba(0,0,0,.30)'); r.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ name: 'Person_Spot', map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), n);
  mesh.name = 'person_spots';
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  mesh.count = 0;
  const m = new THREE.Matrix4(), size = new THREE.Vector3();
  let used = 0;
  return {
    mesh, begin() { used = 0; },
    put(x, y, z, wide, deep, yaw = 0) { if (used < n) mesh.setMatrixAt(used++, m.makeRotationY(yaw).scale(size.set(wide, 1, deep)).setPosition(x, y + 0.012, z)); },
    end() { mesh.count = used; mesh.instanceMatrix.needsUpdate = true; },
  };
}

/**
 * people: figures of createCrew() (places in the frame of `group`); looks: name of the look of everybody, the
 * player's last; limit: { count, near, middle, reach } of the picture quality; fx: light effects of the world.
 * ground(x, z, y): height of the floor there or null, for feet on stairs.
 */
export function createCrowd(kit, { people, looks, limit, shadows = true, fx = () => {}, ground = null }) {
  const group = new THREE.Group(), cast = [], spots = createSpots((limit.count + 1) * 3), steps = [limit.near, limit.middle];
  group.name = 'people';
  const toolMat = new THREE.MeshStandardMaterial({ name: 'Person_Tool', vertexColors: true, roughness: 0.55, metalness: 0.1 }), sparkMat = new THREE.MeshBasicMaterial({ name: 'Person_Spark', color: 0xcfe6ff });
  toolMat.userData.noGrowth = true;
  fx(toolMat);
  group.add(spots.mesh);
  const M = new THREE.Matrix4();
  let had = new Set(), head = null;

  const restOf = (a) => (a.act.seat ? { kind: 'sit', y: (a.p ? a.p.pos.y : a.m.y) + a.act.seat + 0.095 * a.size } : null);
  function make(i) {
    const id = looks[i], look = LOOKS.find((l) => l.id === id), p = people[i], tall = kit.file.people.find((q) => q.id === id);
    if (!look || !tall) throw new Error('people: no look called ' + id);
    const seed = (i * 0.618 + 0.11) % 1, at = p ? { x: p.pos.x, y: p.pos.y, z: p.pos.z, yaw: p.yaw } : { y: -500 }, m = createMotion(createRig(kit.file.jointsOf(id)), { ...at, seed: seed * 6 });
    const body = createBody(kit.dresser, id, look, m, { own: !p }), mesh = body.mesh;
    fx(mesh.material);
    mesh.userData.motion = 0;
    mesh.receiveShadow = true;
    mesh.visible = false;
    solve(m);
    body.place();
    group.add(mesh);
    const a = { i, p, m, body, seed, size: m.rig.height / 1.63, yaw: m.yaw, tools: {}, act: null, wait: 0, late: 0 };
    if (p) p.size = a.size;
    if (p) { // let the pose settle, so that nobody is seen getting into it
      const act = actOf(p, 0, seed, [m.x, m.y, m.z], m.yaw, null, a.size);
      for (let k = 0; k < 20; k++) stepMotion(m, 0.05, { ...act, rest: restOf({ act, m, size: a.size }), x: m.x, y: m.y, z: m.z, yaw: m.yaw });
    }
    cast[i] = a;
    return a;
  }
  function tool(a, name) {
    if (a.tools[name]) return a.tools[name];
    const bone = TOOLS[name], mesh = new THREE.Mesh(toolShape(name, a.m.rig, bone.endsWith('R') ? 1 : 0), name === 'spark' ? sparkMat : toolMat);
    mesh.name = 'tool_' + name;
    mesh.matrixAutoUpdate = false;
    mesh.frustumCulled = false;
    mesh.castShadow = false;
    group.add(mesh);
    return (a.tools[name] = { mesh, at: BONES.indexOf(bone) * 16, along: a.m.rig.arm[bone.endsWith('R') ? 1 : 0].thumb }); // along: up its shaft
  }
  const show = (a, on) => { a.body.mesh.visible = on; if (!on) for (const t of Object.values(a.tools)) t.mesh.visible = false; };

  function draw(a, d, t) {
    const { m, body } = a, lv = a.own ? 3 : levelFor(d, steps, body.mesh.visible ? body.level : 0), near = lv < 2 || a.own, acts = Boolean(a.act && a.act.moves) || m.v > 0.05;
    body.show(lv);
    a.wait -= 1;
    if (near || a.wait < 0) { solve(m); a.wait = 1; } // far away every second picture is enough
    body.place();
    body.mesh.castShadow = shadows && lv < 2;
    if (acts && lv < 2) body.mesh.userData.motion += 1; // hands move while the place stays the same (../scene/shadowCache.js)
    const wanted = (lv < 2 || a.own) && a.act && a.act.tools ? a.act.tools : [];
    for (const name of wanted) tool(a, name);
    for (const [name, q] of Object.entries(a.tools)) {
      q.mesh.visible = wanted.includes(name) && (name !== 'spark' || Math.sin(t * 61) * Math.sin(t * 37 + 1) > -0.35);
      if (q.mesh.visible) { q.mesh.matrix.fromArray(m.bones, q.at).premultiply(M.makeTranslation(m.x, m.y, m.z)); if (a.act.slip) q.mesh.matrix.multiply(M.makeTranslation(...q.along.map((v) => v * a.act.slip))); q.mesh.matrixWorldNeedsUpdate = true; }
    }
    const [hx, , hz] = placeOf(m, 'hips');
    spots.put(hx, m.y, hz, 0.78, 0.62, m.yaw);
    if (lv < 2) for (const f of m.feet) { const k = Math.max(0.4, 1 - (f.lift || 0) * 4); spots.put(f.x + Math.sin(f.yaw) * 0.06, f.y, f.z + Math.cos(f.yaw) * 0.06, 0.2 * k, 0.4 * k, f.yaw); }
  }

  return {
    group, limit,
    /** Makes the bodies one after the other; pause() lets the page breathe between two of them. */
    async build(pause, left = () => false) { for (let i = 0; i < looks.length && !left(); i++) { if (!cast[i]) make(i); await pause(); } },
    /** For checks: who has a body now. */
    get shown() { return cast.filter((a) => a && a.body.mesh.visible).map((a) => ({ id: a.p ? a.p.id : 'player', look: a.body.id, level: a.body.level, triangles: a.body.triangles[a.body.level], pose: a.act && a.act.pose, tools: Object.entries(a.tools).filter(([, q]) => q.mesh.visible).map(([k]) => k) })); },
    figure: (i) => cast[i] || null,
    /** How far the player's own head has moved from where it is when one stands upright: [x, y, z] or null (first person). */
    get head() { return head; },
    /** Where the player's own figure stands: { x, y, z, yaw, size }, or null while it is not drawn. For what it carries. */
    get frame() { const me = cast[people.length]; return me && me.body.mesh.visible ? { x: me.m.x, y: me.m.y, z: me.m.z, yaw: me.yaw, size: me.size } : null; },
    /** t, dt: seconds; eye: camera; player: null or the figure of the player (third person). Returns the indices drawn here. */
    update(t, dt, eye, player = null, visitor = null) {
      const dist = people.map((p, i) => (cast[i] ? Math.hypot(p.pos.x - eye.x, p.pos.y + 1 - eye.y, p.pos.z - eye.z) : Infinity));
      const chosen = chooseBodies(dist, limit.count, limit.reach, had), now = new Set(chosen);
      spots.begin();
      for (const i of chosen) {
        const a = cast[i], p = a.p, at = [p.pos.x, p.pos.y, p.pos.z];
        if (!had.has(i)) { a.yaw = p.yaw; show(a, true); }
        a.yaw = p.route || p.anim === 'walk' ? p.yaw : turnTo(a.yaw, p.yaw, dt, 5);
        a.act = actOf(p, t, a.seed, at, a.yaw, visitor, a.size);
        stepMotion(a.m, dt, { ...a.act, rest: restOf(a), x: at[0], y: at[1], z: at[2], yaw: a.yaw, ground: p.route || p.led === 'foot' ? ground : null });
        draw(a, dist[i], t);
      }
      for (const i of had) if (i < people.length && !now.has(i)) show(cast[i], false);
      had = now;
      const me = cast[people.length];
      head = null;
      if (me) {
        const on = Boolean(player);
        if (on) {
          me.act = player.act || { pose: 'idle' };
          // seen from its own eyes the head is left out, and the body stands as far back as the eyes are in front of the neck
          const own = Boolean(player.own), back = own ? 0.1 : 0;
          me.own = own;
          me.yaw = me.body.mesh.visible ? turnTo(me.yaw, player.yaw, dt, 9) : player.yaw;
          // local: hands given from the person, for what is carried; hands: places that do not go along
          const px = player.x - Math.sin(me.yaw) * back, pz = player.z - Math.cos(me.yaw) * back, mine = me.act.local ? placed({ hands: me.act.local }, [px, player.y, pz], me.yaw, me.size).hands : null;
          const hands = mine ? mine.map((h, i) => (me.act.hands && me.act.hands[i]) || h) : me.act.hands;
          stepMotion(me.m, dt, { pose: me.act.pose, hands, feet: me.act.feet || null, stoop: !me.act.feet, bend: me.act.bend || 0, x: px, y: player.y, z: pz, yaw: me.yaw, look: me.act.look || null, quick: 7, ground });
          if (!me.body.mesh.visible) show(me, true);
          draw(me, Math.hypot(player.x - eye.x, player.y + 1 - eye.y, player.z - eye.z), t);
          if (!own) chosen.push(people.length);
          else { // the eyes go along with the head, which is where the body was made plus what it bends
            const h = placeOf(me.m, 'head'), r = me.m.rig.of('head'), s = Math.sin(me.yaw), c = Math.cos(me.yaw);
            head = [h[0] - me.m.x - s * r[2], h[1] - me.m.y - r[1], h[2] - me.m.z - c * r[2]];
          }
        } else if (me.body.mesh.visible) show(me, false);
      }
      spots.end();
      return chosen;
    },
    dispose() {
      for (const a of cast) if (a) { a.body.dispose(); for (const q of Object.values(a.tools)) q.mesh.geometry.dispose(); }
      spots.mesh.material.map.dispose(); spots.mesh.material.dispose(); spots.mesh.geometry.dispose(); spots.mesh.dispose();
      toolMat.dispose(); sparkMat.dispose();
      group.removeFromParent();
    },
  };
}
