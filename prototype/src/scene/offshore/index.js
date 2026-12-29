// The offshore world for ../shell.js (ROADMAP Stage 1g). Fetched only when the learner chooses
// OFFSHORE. 1g.2: the sea with its horizon, buoys, the seabed and the view under water; 1g.3: the
// jack-up rig (./jackup.js); 1g.4: the production platform (./platform.js); 1g.5: the supply vessel
// beside it (./vessel.js) and moving cranes (./cranes.js, ./lifting.js). 1h.3: the rig drills through a
// slot of the wellhead platform (./wellhead.js), from which a bridge leads to the production platform.
// The visitor is at one of the two large installations, the 'station': it has its own views, walking
// grid and lamps, and it is drawn in full; of the other one the outside is drawn. Whoever walks over
// the bridge comes from one to the other.
// ILLUSTRATIVE (Class C) scenery; places and depths: ./layout.js.
import * as THREE from 'three';
import { ON_DEMAND } from '../equipment.js';
import { SEA_LEVEL, SEABED, SEA_POSTS, STANDS, HULL, LEGS, LEG_RADIUS, PLATFORM_AT, DECKS, DECK, DEPTH_MARKS, WELLHEAD, WELLHEAD_DECKS, BRIDGE, jacketLeg } from './layout.js';
import { createSea } from './sea.js';
import { createSeabed, seabedAt } from './seabed.js';
import { createSurroundings } from './buoys.js';
import { MAX_WAVE } from './waves.js';
import { createJackup } from './jackup.js';
import { createCarryBinding } from '../carryBinding.js';
import { createHandBinding } from '../handBinding.js';
import { laddersOf } from '../../nav/ladders.js';
import { doorsOf } from '../../nav/doors.js';
import { CABIN_ROOM } from '../../nav/cameraDirector.js';
import { createDoorways } from '../doorways.js';
import { createLoads } from '../loads.js';
import { thingsOf } from '../../hands/loads.js';
import { COMPANY, createCompany, crewThings } from '../../people/company.js';
import { createPlatform } from './platform.js';
import { createWellhead } from './wellhead.js';
import { createVessel } from './vessel.js';
import { createLifting, settleLoads } from './lifting.js';
import { createCraneLesson } from './craneLesson.js';
import { createJackupLesson } from './jackupLesson.js';
import { createSeparatorLesson } from './separatorLesson.js';
import { createExportLesson } from './exportLesson.js';
import { createCompressorLesson } from './compressorLesson.js';
import { createWellLesson } from './wellLesson.js';
import { createSafetyLesson } from './safetyLesson.js';
import { createMusterLesson } from './musterLesson.js';
import { createDeckLesson } from './deckLesson.js';
import { createWallScreens } from './wallScreens.js';
import { PEOPLE, planOf } from '../../core/loadPlan.js';
import { applyWorldFx, fxUniforms, setDaylight, setOther, setSea, createPoolTexture, clearPools, useDaylight } from '../worldFx.js';

/** Is the point inside the outline [[x, z], ...]? */
function inside(outline, x, z) {
  let on = false;
  outline.forEach(([ax, az], i) => { const [bx, bz] = outline[(i + 1) % outline.length]; if ((az > z) !== (bz > z) && x < ax + ((z - az) / (bz - az)) * (bx - ax)) on = !on; });
  return on;
}
export const OFFSHORE_PLACE = {
  rooms: [CABIN_ROOM],
  overview: { pos: [-52, 26, 96], target: [16, 4, 0] }, portrait: { pos: [-84, 56, 158], target: [5, 2, 4] },
  startWalk: { x: 47, y: 0, z: -26, yaw: 1.2 },
  reach: { minX: -160, maxX: 180, minZ: -160, maxZ: 160, minY: SEA_LEVEL, maxY: 60 }, floor: SEA_LEVEL, far: 420,
  shadow: { half: 76, x: 36, y: 0, z: 0 },
  heightAt: () => SEA_LEVEL + MAX_WAVE + 0.4,
  /** What a ray from o along d meets of the installation: a point on the main deck, the bridge or the wellhead platform, or null. */
  deckAt(o, d) {
    if (d[1] > -0.02) return null;
    const on = (y, has) => { const t = (y - o[1]) / d[1], x = o[0] + d[0] * t, z = o[2] + d[2] * t; return t > 0 && has(x, z) ? [x, y, z] : null; };
    return on(0, (x, z) => inside(HULL, x, z) || (x > BRIDGE.x[0] && x < BRIDGE.x[1] && Math.abs(z - BRIDGE.z) < BRIDGE.half))
      || on(WELLHEAD_DECKS[1], (x, z) => x > WELLHEAD.minX && x < WELLHEAD.maxX && z > WELLHEAD.minZ && z < WELLHEAD.maxZ);
  },
};
export const UNDERWATER_PLACE = {
  overview: { pos: [-28, -48, 50], target: [8, -46, 4] }, portrait: { pos: [-26, -47, 62], target: [10, -46, 10] },
  startWalk: OFFSHORE_PLACE.startWalk,
  reach: { minX: -110, maxX: 110, minZ: -110, maxZ: 110, minY: SEABED, maxY: SEA_LEVEL - 3 }, floor: SEABED + 0.5, far: 120,
  shadow: OFFSHORE_PLACE.shadow, ceiling: SEA_LEVEL - MAX_WAVE - 0.8, polar: Math.PI * 0.72,
  heightAt: seabedAt,
};

const [PX, , PZ] = PLATFORM_AT;
const ladders = { jackup: laddersOf('jackup'), platform: laddersOf('platform', PLATFORM_AT) };
const from = (x, y, z) => [PX + x, y, PZ + z];
export const PLATFORM_PLACE = {
  rooms: [[7.07, 17.13, 0, 3.4, -13.33, -4.67], [6.97, 13.13, 7, 10.3, -13.33, -4.47]].map(([x0, x1, y0, y1, z0, z1]) => ({ x: [PX + x0, PX + x1], y: [y0, y1], z: [PZ + z0, PZ + z1], filled: true })), // switch room, control room
  overview: { pos: from(-62, 27, 76), target: from(5, 2, 9) }, portrait: { pos: from(-92, 40, 118), target: from(3, 2, 10) },
  startWalk: { x: PX + 5.2, y: 7, z: PZ - 13.6, yaw: 1.35 },
  reach: { minX: PX - 140, maxX: PX + 120, minZ: PZ - 120, maxZ: PZ + 180, minY: SEA_LEVEL, maxY: 60 }, floor: SEA_LEVEL, far: 420,
  shadow: { half: 58, x: PX - 4, y: 4, z: PZ },
  heightAt: OFFSHORE_PLACE.heightAt,
  mapHeight: true, // several decks above each other: the map leads to the one the visitor is on
  /** The first deck that a ray from o along d meets, or null. */
  deckAt(o, d) {
    if (Math.abs(d[1]) < 0.02) return null;
    let best = null;
    for (const y of DECKS) {
      const t = (y - o[1]) / d[1], x = o[0] + d[0] * t, z = o[2] + d[2] * t;
      if (t > 0 && (!best || t < best.t) && Math.abs(x - PX) < DECK.x && Math.abs(z - PZ) < DECK.z) best = { t, at: [x, y, z] };
    }
    return best && best.at;
  },
};
/** The seabed is one piece that is laid under the installation where the visitor is. */
const PLATFORM_UNDERWATER = {
  overview: { pos: from(-50, -50, 58), target: from(-2, -45, 2) }, portrait: { pos: from(-55, -48, 58), target: from(-9, -46, 7) },
  startWalk: PLATFORM_PLACE.startWalk,
  reach: { minX: PX - 110, maxX: PX + 110, minZ: PZ - 110, maxZ: PZ + 110, minY: SEABED, maxY: SEA_LEVEL - 3 }, floor: SEABED + 0.5, far: 120,
  shadow: PLATFORM_PLACE.shadow, ceiling: UNDERWATER_PLACE.ceiling, polar: UNDERWATER_PLACE.polar,
  heightAt: (x, z) => seabedAt(x - PX, z - PZ),
};
/** The depths are written along a leg: of the rig, or at a corner of the jacket. */
const alongLeg = (at) => () => DEPTH_MARKS.map((depth, i) => {
  const last = i === DEPTH_MARKS.length - 1, y = last ? SEABED + 1.6 : SEA_LEVEL - depth, [x, z] = at(y);
  return { at: [x, y, z], depth, end: i === 0 ? 'top' : last ? 'bed' : null };
});
const LEG_MARKS = {
  rig: alongLeg(() => [LEGS[1][0] + LEG_RADIUS + 1.2, LEGS[1][1] + 1.2]),
  platform: alongLeg((y) => { const [x, z] = jacketLeg(-18, 1, y); return [x - 1.1, z + 1.1]; }),
};
export const PLACES = { rig: [OFFSHORE_PLACE, UNDERWATER_PLACE], platform: [PLATFORM_PLACE, PLATFORM_UNDERWATER] };

export function createOffshoreWorld(shell, { files, tracker }) {
  const { diag, surface, compile, reveal, tier, sky, scene, sun, hemi } = shell;
  const detail = tier.scenery;
  const { filesOf } = planOf('offshore');
  if (!tier.closeups.count) tracker.leaveOut(filesOf('equipment'));
  tracker.leaveOut(filesOf('equipment').filter((f) => ON_DEMAND.some((id) => f.startsWith(`equipment/${id}.`)))); // otherwise the note about loading never goes away
  if (!tier.people.count) tracker.leaveOut(PEOPLE);
  const LIGHT = { rig: ['offshore/jackup_light.bin', [0, 0, 0]], platform: ['offshore/platform_light.bin', PLATFORM_AT] }, lit = {}; // daylight worked out before, one block for each installation
  if (tier.daylight) useDaylight(true); else tracker.leaveOut(Object.values(LIGHT).map(([file]) => file));
  let loads = null; // what one can lift and carry (1h.5), on both installations
  let sea = null, bed = null, around = null, run = 0, shown = false, diving = false, close = false, station = 'rig';
  const company = (place) => (o) => createCompany({ plan: COMPANY[place], things: loads.others.filter((d) => d.homePlace === place), ...o }); // what the crew does together
  const rig = createJackup(shell, { files, company: company('jackup') }), platform = createPlatform(shell, { files, kits: rig.kits, bridge: true, carrying: createCarryBinding, doors: (o) => createDoorways({ list: doorsOf('platform', PLATFORM_AT), ...o }), company: company('platform') }), wellhead = createWellhead(shell, { files });
  const vessel = createVessel(shell, { files, kits: rig.kits });
  let lifting = null, lesson = null, working = 0, past = false; // working: how many load() have not ended yet; past: the present one goes on without the vessel
  let grips = null, moving = null, plant = null, pumping = null, press = null, flowing = null, alarm = null, gather = null, pad = null, screens = null, active = null; // the exercise with the whole rig; the one on the separator; on the export pumps; on the gas compressor; on the first well; alarm and fire water; the screens of the control room; the exercise that runs
  const waiting = [], ready = { crane: () => lesson, jackup: () => moving, separator: () => plant, export: () => pumping, compressor: () => press, wells: () => flowing, safety: () => alarm, muster: () => gather, helideck: () => pad }; // exercises that wait for what they show
  let early = null; // the first state comes before the start
  const wake = () => { for (const w of [...waiting]) if (ready[w.id]()) { waiting.splice(waiting.indexOf(w), 1); w.ok(); } };
  const stations = { rig, platform }, now = () => stations[station], placeNow = () => PLACES[station][diving ? 1 : 0];
  const got = new Map(); // files that arrived, kept for a retry of the rest
  const need = async (file) => { if (!got.has(file)) got.set(file, await files.bytes(file)); return got.get(file); };
  const all = async (list) => { const r = await Promise.allSettled(list.map(need)); const bad = r.find((x) => x.status === 'rejected'); if (bad) throw bad.reason; return r.map((x) => x.value); };
  const done = new Set(); // optional parts that are in place
  let rigBuilt = null;
  const turned = new THREE.Euler();
  const water = { color: new THREE.Color(), near: 2, far: 112 }, light = new THREE.Color(), deep = new THREE.Color(), high = new THREE.Color();
  setSea(SEA_LEVEL, true);

  function build() {
    sea = createSea({ level: SEA_LEVEL, detail, sky: sky.uniforms, posts: SEA_POSTS.rig, stands: STANDS });
    around = createSurroundings({ detail });
    bed = createSeabed({ applySet: shell.applySet, detail, pixelRatio: shell.renderer.getPixelRatio() });
    bed.group.add(around.below);
    for (const g of [around.group, bed.group]) g.traverse((o) => { if (o.isMesh) applyWorldFx(o.material); });
    bed.group.visible = false;
    const bodiesOf = (place) => { const p = place === 'jackup' ? rig : platform; return p.traffic ? p.traffic.bodies : null; };
    loads = createLoads({ list: [...thingsOf('jackup'), ...thingsOf('platform', PLATFORM_AT)], others: [...crewThings('jackup'), ...crewThings('platform', PLATFORM_AT)], parent: surface, shadows: tier.shadows !== 'off', fx: applyWorldFx, bodiesOf, at: () => ({ place: station === 'rig' ? 'jackup' : 'platform', grid: now().nav, traffic: now().traffic }) });
  }
  async function load() {
    working += 1;
    try { return await loadAll(); } finally { working -= 1; if (!working) giveUp(); }
  }
  const giveUp = () => { for (const w of waiting.splice(0)) w.no(new Error('what the exercise shows is not there')); };
  async function loadAll() {
    const mine = ++run;
    past = false;
    try {
      const arriving = all(filesOf('rig'));
      arriving.catch(() => {}); // reported below; the sea is built meanwhile
      if (!sea) {
        await tracker.run('build-marine', async () => build());
        sea.group.visible = around.group.visible = false;
        surface.add(sea.group, around.group, bed.group);
      }
      const parts = await arriving;
      if (mine !== run) return false;
      rigBuilt = rigBuilt || tracker.run('build-rig', async () => { await rig.build(parts); await wellhead.build(parts.slice(-2)); rig.group.add(wellhead.group); });
      try { await rigBuilt; } catch (e) { rigBuilt = null; throw e; }
      for (const f of filesOf('rig')) got.delete(f);
      if (mine !== run) return false;
      if (!shown) settle();
      if (!shown) {
        shell.refreshTime();
        await tracker.run('compile-marine', async () => { for (const g of [sea.group, around.group, rig.group, loads.group]) await compile(g); });
        await tracker.run('first-picture', () => reveal([sea.group, around.group, rig.group], true));
        if (mine !== run) return false;
        shown = true;
        shell.arrive(tracker);
      }
    } catch (e) {
      diag.loadError = String((e && e.message) || e);
      diag.assets = 'error: ' + diag.loadError;
      return false;
    }
    shell.ready();
    const missing = new Set(tracker.snapshot().failed.map((f) => f.id));
    const one = async (id, job) => {
      if (done.has(id) && !missing.has(id)) return;
      try { await job(); done.add(id); } catch (e) { diag.optionalErrors = [...(diag.optionalErrors || []), String((e && e.message) || e)].slice(-8); }
    };
    await one('site', async () => {
      const parts = await all(filesOf('site'));
      if (mine !== run) return;
      await tracker.run('build-site', async () => { await rig.furnish(parts); await wellhead.furnish(rig.kits().detail, ...parts.slice(3)); });
      if (!wellhead.linked) rig.traffic.bodies.put('bridge', wellhead.barrier);
      if (station === 'rig') shell.director.setBodies(rig.traffic.bodies);
      for (const f of filesOf('site')) got.delete(f);
    });
    if (mine !== run) return false;
    moving = moving || createJackupLesson({ shell, rig, wellhead, sea: () => sea });
    wake();
    await Promise.all([
      one('env/sky_1k.hdr', () => shell.loadSky(files).then(() => { if (mine === run) sea.setSky(sky.uniforms.map.value); })),
      ...Object.entries(LIGHT).map(([id, [file, at]]) => tier.daylight && one(file, () => shell.loadDaylight(files, file, at).then((d) => { if (mine !== run) return; lit[id] = d; if (id === station) setDaylight(d); }))),
      ...filesOf('textures').filter((f) => f.startsWith('textures/')).map((f) => one(f, () => files.picture(f.slice(9, -5)))),
    ]);
    if (mine !== run) return false;
    await one('platform', async () => {
      const parts = await all(filesOf('platform'));
      if (mine !== run) return;
      await tracker.run('build-platform', async () => { await platform.build(parts); await wellhead.link(platform.kit); });
      if (rig.traffic) rig.traffic.bodies.drop('bridge');
      plant = createSeparatorLesson({ shell, platform });
      pumping = createExportLesson({ shell, platform });
      press = createCompressorLesson({ shell, platform });
      flowing = createWellLesson({ shell, platform });
      alarm = createSafetyLesson({ shell, platform, pumping });
      gather = createMusterLesson({ shell, platform });
      pad = createDeckLesson({ shell, platform });
      screens = createWallScreens({ parent: platform.dry, at: PLATFORM_AT, fine: !['low', 'minimal'].includes(shell.tierName) });
      await shell.compile(screens.mesh);
      wake();
      for (const f of filesOf('platform')) got.delete(f);
    });
    if (mine !== run) return false;
    if (platform.ready) await one('vessel', async () => {
      const parts = await all(filesOf('vessel'));
      if (mine !== run) return;
      await tracker.run('build-vessel', () => vessel.build(parts));
      lifting = createLifting({ cranes: platform.cranes, list: platform.craneList, vessel });
      lesson = createCraneLesson({ shell, platform, vessel });
      wake();
      for (const f of filesOf('vessel')) got.delete(f);
    });
    if (mine !== run) return false;
    if (!lesson) { past = true; giveUp(); }
    if (tier.people.count && [rig, platform, vessel].some((p) => p.figuresReady && !crowds.has(p))) { done.delete('people'); await one('people', loadPeople); }
    // detailed machines last, one after the other
    if (tier.closeups.count > 0) for (const id of rig.machines) { if (mine !== run) return false; await one('machine ' + id, () => rig.equipment.load(id)); }
    if (mine !== run) return false;
    if (tier.closeups.count > 0 && platform.ready) for (const id of platform.machines) { if (mine !== run) return false; await one('machine ' + id, () => platform.equipment.load(id)); }
    if (mine !== run) return false;
    if (tier.closeups.count > 0 && platform.carry) await one('machine crane_station', () => platform.carry.load());
    if (mine !== run) return false;
    if (!done.has('bed')) { done.add('bed'); await compile(bed.group); } // so that the first dive does not wait for the graphics card
    if (mine !== run) return false;
    tracker.mark('complete', performance.now());
    diag.completeMs = Math.round(performance.now());
    diag.assets = 'ready';
    shell.redrawShadows();
    return true;
  }

  // figures with a skeleton for the people around the camera (1h.5), the nearest crew first
  let kit = null, gone = false;
  const crowds = new Map();
  async function loadPeople() {
    const [{ createKit, giveBodies }, bytes] = await Promise.all([import('../../people/crowd.js'), kit ? null : all(PEOPLE)]);
    if (gone) return;
    kit = kit || await createKit(bytes);
    for (const place of station === 'rig' ? [rig, platform, vessel] : [platform, vessel, rig]) {
      if (gone || crowds.has(place) || !place.figuresReady) continue;
      const crowd = await place.embody((crew, list, { player, ...o }) => giveBodies(kit, crew, [...list.map((c) => c.look), ...(player ? ['player'] : [])], { shell, ...o, left: () => gone }));
      if (crowd) crowds.set(place, crowd);
    }
    if (gone) { kit.dispose(); return; }
    for (const f of PEOPLE) got.delete(f);
  }

  /** The water around the camera: brighter near the surface, darker and bluer below. */
  function tintWater() {
    const depth = THREE.MathUtils.clamp((SEA_LEVEL - shell.camera.position.y) / (SEA_LEVEL - SEABED), 0, 1);
    water.color.copy(high).lerp(deep, depth ** 0.8);
    scene.fog.color.copy(water.color);
    scene.background.copy(water.color);
  }
  function applyTime(s, under) {
    if (!sea) return;
    if (!under) {
      hemi.intensity += 0.55 * s.stars; // nothing but the moon lights the open sea
      const day = 1 - s.stars, air = [s.haze[0] * (1 - 0.12 * day), s.haze[1] * (1 - 0.02 * day), s.haze[2] * (1 + 0.07 * day)]; // no dust in the air out here
      sky.uniforms.haze.value.setRGB(...air);
      scene.fog.color.setRGB(...air);
    }
    around.applyTime(s);
    rig.applyTime(s, under);
    wellhead.applyTime(s);
    platform.applyTime(s);
    vessel.applyTime(s);
    if (diving && !under) {
      const day = Math.max(0.16, Math.min(1, (Math.max(0, s.sunDir[1]) * s.sunI) / 2.1));
      light.setRGB(0.55, 0.95, 1.0).multiplyScalar(day);
      high.setRGB(0.030, 0.205, 0.235).multiplyScalar(day);
      deep.setRGB(0.006, 0.058, 0.090).multiplyScalar(day);
      sky.mesh.visible = false;
      scene.background = scene.background && scene.background.isColor ? scene.background : new THREE.Color();
      scene.fog.near = water.near;
      scene.fog.far = water.far;
      scene.environmentIntensity = 0.1 * day;
      sun.color.setRGB(0.62, 0.95, 1);
      sun.intensity = 4.2 * day;
      hemi.color.setRGB(0.42, 0.86, 1);
      hemi.groundColor.setRGB(0.22, 0.36, 0.34);
      hemi.intensity = 2.6 * day;
      shell.renderer.toneMappingExposure = 1.05;
      bed.applyTime(light);
      tintWater();
    }
    sea.applyTime(s, diving);
  }
  function showAll() {
    // under water the legs of both are seen; on the bridge both are drawn in full
    for (const [id, s] of Object.entries(stations)) s.show(id === station, diving, diving || close);
    wellhead.show(diving);
    vessel.show(station === 'platform', diving);
  }
  /** Somebody on the bridge or at its ends is near both installations. */
  function lookAround() {
    const { x, z } = shell.camera.position, was = close;
    close = platform.ready && x > BRIDGE.x[0] - 4 && x < BRIDGE.x[1] + 3 && Math.abs(z - BRIDGE.z) < 14 && shell.camera.position.y < 14;
    if (close !== was) showAll();
  }
  /** Everything that depends on the place of the visitor. */
  function settle() {
    showAll();
    clearPools();
    const { lamps, area } = now().lamps;
    createPoolTexture(station === 'rig' ? [...lamps, ...wellhead.lamps] : lamps, area);
    sea.setPosts(SEA_POSTS[station]);
    setOther(station === 'rig' ? [PX, PZ, 32, 19] : [38, 0, 55, 34]);
    bed.group.position.set(station === 'rig' ? 0 : PX, 0, station === 'rig' ? 0 : PZ);
    around.below.visible = station === 'rig';
    shell.director.setGrid(now().nav);
    shell.director.setBodies(now().traffic ? now().traffic.bodies : null);
    shell.director.clearAt = now().clearAt;
  }
  /** What the crane carries or has put down on the platform cannot be walked through. */
  function loadsInTheWay() {
    const { bodies } = platform.traffic;
    for (const [name, { group, size }] of Object.entries(vessel.loads)) {
      const { x, y, z } = group.position;
      turned.setFromQuaternion(group.quaternion, 'YXZ');
      bodies.put(name, { kind: 'load', x, y, z, hx: size[0] / 2, hz: size[2] / 2, h: size[1], yaw: turned.y, hanging: name === (lesson.load || lifting.name) && y > DECKS[2] + 0.4 });
    }
  }
  /** The people of the vessel can be met from the platform. */
  const aboard = (people) => (people && station === 'platform' && !diving ? [...people, ...vessel.people] : people);
  function crewAt(id) {
    const p = id.startsWith('sv-') && vessel.people.find((q) => q.id === id);
    return p ? [p.pos.x, p.pos.y + 2.15, p.pos.z] : now().crewAt(id);
  }
  /** To the other installation; false while it is not there yet. onFoot: the visitor stays where they are, see `crossing`. */
  function goTo(id, { onFoot = false } = {}) {
    if (!shown || id === station || !stations[id] || (id === 'platform' && !platform.ready) || shell.underground) return false;
    station = id;
    if (lit[id]) setDaylight(lit[id]);
    settle();
    shell.director.setPlace(placeNow());
    shell.refreshTime();
    if (!onFoot) shell.director.overview(0);
    shell.redrawShadows();
    return true;
  }
  /** The installation that somebody on foot reaches over the bridge in this moment, or null. Both walking grids hold the place. */
  function crossing() {
    const w = shell.director.mode === 'walk' ? shell.director.walker : null, edge = BRIDGE.x[0];
    if (!w || diving || !platform.ready || Math.abs(w.y) > 1) return null;
    if (station === 'rig') return w.x < edge - 1.9 ? 'platform' : null;
    return w.x > edge - 0.95 && w.vx > 0.2 && Math.abs(w.z - BRIDGE.z) < 0.7 ? 'rig' : null;
  }
  function dive(on) {
    if (!shown || on === diving || shell.underground) return false;
    diving = on;
    bed.group.visible = on;
    showAll();
    fxUniforms.fxSea.value.y = on ? 1 : 0;
    if (!on) { sky.mesh.visible = true; scene.background = null; }
    shell.director.setPlace(placeNow());
    shell.refreshTime();
    shell.director.overview(0);
    shell.redrawShadows();
    return true;
  }

  return {
    get place() { return placeNow(); }, surfaces: ['paint', 'floor', 'grating', 'ground'],
    load, applyTime, dive, before(view, dt, clock) { rig.before(view, dt, clock); if (active) active.before(dt, clock); }, resize(h) { rig.resize(h); wellhead.resize(h); platform.resize(h); vessel.resize(h); },
    /** The rig is not where it was when its light was worked out. */
    get displaced() { return Boolean(moving && moving.running && station === 'rig'); },
    goTo, get crossing() { return crossing(); }, get station() { return station; }, get stations() { return { rig: shown, platform: platform.ready }; },
    get diving() { return diving; }, get marks() { return diving ? LEG_MARKS[station]() : []; },
    after(view, dt, clock) {
      if (shell.underground) return;
      sea.standing = moving && moving.running ? 0 : 1;
      sea.update(clock);
      around.update(clock);
      if (!diving) lookAround();
      if (moving && moving.running) moving.update(dt, clock);
      const walker = shell.director.mode === 'walk' ? shell.director.walker : null;
      loads.shown = !diving && !(moving && moving.running);
      loads.before(dt, walker);
      rig.after(view, dt);
      wellhead.after(clock);
      platform.after(dt, clock);
      if (plant && station === 'platform' && !diving) { alarm.update(dt, clock); press.update(dt, clock); flowing.update(dt); gather.update(dt, clock); plant.update(dt, clock); pumping.update(dt); screens.update({ plant: plant.shows, pumps: pumping.shows, gas: press.shows, wells: flowing.shows, alarm: alarm.shows }, shell.camera.position, clock); }
      const crowd = crowds.get(now()); // the player is drawn with the people of the place
      loads.after(dt, { eye: shell.camera.position, walker, figure: crowd && crowd.frame, from: station === 'rig' ? undefined : PLATFORM_AT });
      if (vessel.ready) {
        vessel.update(clock);
        sea.setHull(vessel.group.visible ? vessel.pose : null);
        if (!diving) {
          if (active === lesson && lesson.running) lesson.update(dt, clock); else lifting.update(clock, lesson.fade(dt));
          settleLoads(vessel, lesson.load || lifting.name);
          loadsInTheWay();
        }
        vessel.after(dt, clock);
      } else platform.rest(clock);
      if (pad && station === 'platform' && !diving) pad.update(dt, clock); // it moves one of the cranes
      if (diving) { bed.update(clock); tintWater(); sea.applyWater(water); }
    },
    stage(name) { if (name !== 'surface' && diving) dive(false); },
    dispose() {
      run += 1;
      gone = true;
      for (const c of crowds.values()) c.dispose();
      if (crowds.size) kit.dispose();
      if (diving) { diving = false; sky.mesh.visible = true; scene.background = null; }
    },
    crowds: () => [...crowds.values()],
    areas: [], get people() { return aboard(now().people); }, crewAt, get nav() { return now().nav; }, get ladders() { return ladders[now() === rig ? 'jackup' : 'platform']; }, get doors() { return now().doors; }, get loads() { return loads; }, get company() { return now().company; }, get traffic() { return now().traffic; }, get equipment() { return rig.equipment; },
    /** What the learner can take, carry and use: the control unit of the crane and a radio (../carryBinding.js); and the panels of the platform (../handBinding.js). */
    get hands() {
      if (!grips && platform.carry && platform.equipment) grips = Object.assign(platform.carry, createHandBinding(platform.equipment));
      return platform.carry;
    },
    /** The working crane, for checks and pictures; null while the vessel is not there. */
    get lift() { return lifting; },
    /** The lifting exercise (1g.5b) and the one with the whole rig (1h.3b), the same calls as for the machines of the land rig. */
    ops: {
      /** Resolves when everything is there that the exercise shows; asks for it once more when loading had ended without it. id: of the module */
      load: (models, id = 'crane') => (ready[id]() ? Promise.resolve() : new Promise((ok, no) => { waiting.push({ id, ok, no }); if (!working || (past && id === 'crane')) load(); })).then(() => (ready[id]().load ? ready[id]().load() : null)),
      start(id) { active = ready[id](); if (early) active.set(early); early = null; if (active === pad && lifting) { lifting.rest(); lifting.hold = true; } active.start(id); }, set(state) { if (active) active.set(state); else early = state; }, follow(on) { if (active) active.follow(on); },
      stop() { const was = active; active = early = null; if (was && was.running) { was.stop(); if (was === lesson) lifting.rest(); if (lifting) lifting.hold = false; } },
      anchor: (id, part, of) => (active ? active.anchor(part, of) : null), view: (id, part, of) => (ready[id] && ready[id]() ? ready[id]().view(part, of) : null),
      get running() { return active ? active.running : null; }, get pose() { return moving ? moving.pose : null; },
    },
    /** Where a rotor turns, for its sound; null: nowhere. */
    get rotor() { return pad && !diving ? pad.rotor : null; },
    showFlow(on) { if (rig.flow) rig.flow.on = Boolean(on); },
  };
}
