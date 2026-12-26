// The offshore world for ../shell.js (ROADMAP Stage 1g). Fetched only when the learner chooses
// OFFSHORE. 1g.2: the sea with its horizon, buoys, the seabed and the view under water; 1g.3: the
// jack-up rig (./jackup.js); 1g.4: the production platform (./platform.js); 1g.5: the supply vessel
// beside it (./vessel.js) and moving cranes (./cranes.js, ./lifting.js).
// Both installations stand in the same sea. The visitor is at one of them, the 'station': it has its
// own views, walking grid and lamps, and it is drawn in full; of the other one the outside is drawn.
// ILLUSTRATIVE (Class C) scenery; places and depths: ./layout.js.
import * as THREE from 'three';
import { SEA_LEVEL, SEABED, POSTS, HULL, LEGS, LEG_RADIUS, PLATFORM_AT, PLATFORM_POSTS, DECKS, DECK, DEPTH_MARKS, jacketLeg } from './layout.js';
import { createSea } from './sea.js';
import { createSeabed, seabedAt } from './seabed.js';
import { createSurroundings } from './buoys.js';
import { MAX_WAVE } from './waves.js';
import { createJackup } from './jackup.js';
import { createPlatform } from './platform.js';
import { createVessel } from './vessel.js';
import { createLifting, settleLoads } from './lifting.js';
import { createCraneLesson } from './craneLesson.js';
import { planOf } from '../../core/loadPlan.js';
import { applyWorldFx, fxUniforms, setSea, createPoolTexture, clearPools } from '../worldFx.js';

/** Is the point inside the outline [[x, z], ...]? */
function inside(outline, x, z) {
  let on = false;
  outline.forEach(([ax, az], i) => { const [bx, bz] = outline[(i + 1) % outline.length]; if ((az > z) !== (bz > z) && x < ax + ((z - az) / (bz - az)) * (bx - ax)) on = !on; });
  return on;
}
export const OFFSHORE_PLACE = {
  overview: { pos: [-44, 20, 76], target: [32, 6, 0] }, portrait: { pos: [-78, 34, 122], target: [34, 6, 0] },
  startWalk: { x: 47, y: 0, z: -26, yaw: 1.2 },
  reach: { minX: -160, maxX: 180, minZ: -160, maxZ: 160, minY: SEA_LEVEL, maxY: 60 }, floor: SEA_LEVEL, far: 420,
  shadow: { half: 76, x: 36, y: 0, z: 0 },
  heightAt: () => SEA_LEVEL + MAX_WAVE + 0.4,
  /** What a ray from o along d meets of the installation: a point on the main deck, or null. */
  deckAt(o, d) {
    if (d[1] > -0.02) return null;
    const t = -o[1] / d[1], x = o[0] + d[0] * t, z = o[2] + d[2] * t;
    return t > 0 && inside(HULL, x, z) ? [x, 0, z] : null;
  },
};
export const UNDERWATER_PLACE = {
  overview: { pos: [84, -50, 86], target: [28, -46, 26] }, portrait: { pos: [74, -48, 76], target: [26, -46, 24] },
  startWalk: OFFSHORE_PLACE.startWalk,
  reach: { minX: -110, maxX: 110, minZ: -110, maxZ: 110, minY: SEABED, maxY: SEA_LEVEL - 3 }, floor: SEABED + 0.5, far: 120,
  shadow: OFFSHORE_PLACE.shadow, ceiling: SEA_LEVEL - MAX_WAVE - 0.8, polar: Math.PI * 0.72,
  heightAt: seabedAt,
};

const [PX, , PZ] = PLATFORM_AT;
const from = (x, y, z) => [PX + x, y, PZ + z];
export const PLATFORM_PLACE = {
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
  if (!tier.people) tracker.leaveOut(filesOf('extras'));
  let sea = null, bed = null, around = null, run = 0, shown = false, diving = false, station = 'rig';
  const rig = createJackup(shell, { files }), platform = createPlatform(shell, { files, kits: rig.kits });
  const vessel = createVessel(shell, { files, kits: rig.kits });
  let lifting = null, lesson = null, working = 0, past = false; // working: how many load() have not ended yet; past: the present one goes on without the vessel
  const waiting = []; // lessons that wait for the crane and the vessel
  const stations = { rig, platform }, now = () => stations[station], placeNow = () => PLACES[station][diving ? 1 : 0];
  const got = new Map(); // files that arrived, kept for a retry of the rest
  const need = async (file) => { if (!got.has(file)) got.set(file, await files.bytes(file)); return got.get(file); };
  const all = async (list) => { const r = await Promise.allSettled(list.map(need)); const bad = r.find((x) => x.status === 'rejected'); if (bad) throw bad.reason; return r.map((x) => x.value); };
  const done = new Set(); // optional parts that are in place
  let rigBuilt = null;
  const turned = new THREE.Euler();
  const water = { color: new THREE.Color(), near: 2, far: 112 }, light = new THREE.Color(), deep = new THREE.Color(), high = new THREE.Color();
  setSea(SEA_LEVEL);

  function build() {
    sea = createSea({ level: SEA_LEVEL, detail, sky: sky.uniforms, posts: POSTS });
    around = createSurroundings({ detail });
    bed = createSeabed({ applySet: shell.applySet, detail, pixelRatio: shell.renderer.getPixelRatio() });
    bed.group.add(around.below);
    for (const g of [around.group, bed.group]) g.traverse((o) => { if (o.isMesh) applyWorldFx(o.material); });
    bed.group.visible = false;
  }
  async function load() {
    working += 1;
    try { return await loadAll(); } finally { working -= 1; if (!working) giveUp(); }
  }
  const giveUp = () => { for (const w of waiting.splice(0)) w.no(new Error('the crane is not there')); };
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
      rigBuilt = rigBuilt || tracker.run('build-rig', () => rig.build(parts));
      try { await rigBuilt; } catch (e) { rigBuilt = null; throw e; }
      for (const f of filesOf('rig')) got.delete(f);
      if (mine !== run) return false;
      if (!shown) settle();
      if (!shown) {
        shell.refreshTime();
        await tracker.run('compile-marine', async () => { for (const g of [sea.group, around.group, rig.group]) await compile(g); });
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
      await tracker.run('build-site', () => rig.furnish(parts));
      if (station === 'rig') shell.director.setBodies(rig.traffic.bodies);
      for (const f of filesOf('site')) got.delete(f);
    });
    if (mine !== run) return false;
    await Promise.all([
      one('env/sky_1k.hdr', () => shell.loadSky(files).then(() => { if (mine === run) sea.setSky(sky.uniforms.map.value); })),
      ...filesOf('textures').filter((f) => f.startsWith('textures/')).map((f) => one(f, () => files.picture(f.slice(9, -4)))),
    ]);
    if (mine !== run) return false;
    await one('platform', async () => {
      const parts = await all(filesOf('platform'));
      if (mine !== run) return;
      await tracker.run('build-platform', () => platform.build(parts));
      for (const f of filesOf('platform')) got.delete(f);
    });
    if (mine !== run) return false;
    if (platform.ready) await one('vessel', async () => {
      const parts = await all(filesOf('vessel'));
      if (mine !== run) return;
      await tracker.run('build-vessel', () => vessel.build(parts));
      lifting = createLifting({ cranes: platform.cranes, list: platform.craneList, vessel });
      lesson = createCraneLesson({ shell, platform, vessel });
      for (const w of waiting.splice(0)) w.ok();
      for (const f of filesOf('vessel')) got.delete(f);
    });
    if (mine !== run) return false;
    if (!lesson) { past = true; giveUp(); }
    for (const f of filesOf('extras')) await one(f, async () => { const model = (await files.model(f)).scene; await rig.hero(model); await platform.hero(model); });
    // detailed machines last, one after the other
    if (tier.closeups.count > 0) for (const id of rig.machines) { if (mine !== run) return false; await one('machine ' + id, () => rig.equipment.load(id)); }
    if (mine !== run) return false;
    if (!done.has('bed')) { done.add('bed'); await compile(bed.group); } // so that the first dive does not wait for the graphics card
    if (mine !== run) return false;
    tracker.mark('complete', performance.now());
    diag.completeMs = Math.round(performance.now());
    diag.assets = 'ready';
    shell.redrawShadows();
    return true;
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
    if (!under) hemi.intensity += 0.55 * s.stars; // nothing but the moon lights the open sea
    around.applyTime(s);
    rig.applyTime(s, under);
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
    for (const [id, s] of Object.entries(stations)) s.show(id === station, diving);
    vessel.show(station === 'platform', diving);
  }
  /** Everything that depends on the place of the visitor. */
  function settle() {
    showAll();
    clearPools();
    const { lamps, area } = now().lamps;
    createPoolTexture(lamps, area);
    sea.setPosts(station === 'rig' ? POSTS : PLATFORM_POSTS);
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
  /** To the other installation; false while it is not there yet. */
  function goTo(id) {
    if (!shown || id === station || !stations[id] || (id === 'platform' && !platform.ready) || shell.underground) return false;
    station = id;
    settle();
    shell.director.setPlace(placeNow());
    shell.refreshTime();
    shell.director.overview(0);
    shell.redrawShadows();
    return true;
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
    load, applyTime, dive, before(view, dt, clock) { rig.before(view, dt, clock); if (lesson) lesson.before(dt); }, resize(h) { rig.resize(h); platform.resize(h); vessel.resize(h); },
    goTo, get station() { return station; }, get stations() { return { rig: shown, platform: platform.ready }; },
    get diving() { return diving; }, get marks() { return diving ? LEG_MARKS[station]() : []; },
    after(view, dt, clock) {
      if (shell.underground) return;
      sea.update(clock);
      around.update(clock);
      rig.after(view, dt);
      platform.after(dt, clock);
      if (vessel.ready) {
        vessel.update(clock);
        sea.setHull(vessel.group.visible ? vessel.pose : null);
        if (!diving) {
          if (lesson.running) lesson.update(dt, clock); else lifting.update(clock, lesson.fade(dt));
          settleLoads(vessel, lesson.load || lifting.name);
          loadsInTheWay();
        }
        vessel.after(dt, clock);
      } else platform.rest(clock);
      if (diving) { bed.update(clock); tintWater(); sea.applyWater(water); }
    },
    stage(name) { if (name !== 'surface' && diving) dive(false); },
    dispose() { run += 1; if (diving) { diving = false; sky.mesh.visible = true; scene.background = null; } },
    areas: [], get people() { return aboard(now().people); }, crewAt, get nav() { return now().nav; }, get traffic() { return now().traffic; }, get equipment() { return rig.equipment; },
    /** The working crane, for checks and pictures; null while the vessel is not there. */
    get lift() { return lifting; },
    /** The lifting exercise (1g.5b), the same calls as for the machines of the land rig. */
    ops: {
      /** Resolves when crane and vessel are there; asks for them once more when loading had ended without them. */
      load: () => (lesson ? Promise.resolve() : new Promise((ok, no) => { waiting.push({ ok, no }); if (!working || past) load(); })),
      start(id) { lesson.start(id); }, set(state) { if (lesson) lesson.set(state); }, follow(on) { if (lesson) lesson.follow(on); },
      stop() { if (lesson && lesson.running) { lesson.stop(); lifting.rest(); } },
      anchor: (id, part) => (lesson ? lesson.anchor(part) : null), view: (id, part) => (lesson ? lesson.view(part) : null),
      get running() { return lesson ? lesson.running : null; },
    },
    showFlow(on) { if (rig.flow) rig.flow.on = Boolean(on); },
  };
}
