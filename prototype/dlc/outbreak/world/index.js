// The stage of the game: the simulator's platform at night, and the floor of the quarters as grey shapes.
// It is handed to the simulator as a guest world (src/scene/shell.js) and only shows the state of the
// rules; nothing is decided here. The rules count from the middle of the platform, the stage adds
// PLATFORM_AT. ILLUSTRATIVE (Class C) scenery, fiction.
import * as THREE from 'three';
import {
  FILES, PLATFORM_AREA, PLATFORM_AT, PLATFORM_POSTS, SEA_LEVEL, applyWorldFx, clearPools, createCrew, createPlatform, createPoolTexture, createSea, limbs, makeLadder, setSea, startClimb,
} from '../host.js';
import { doorBox, ladderBoxes, makeFloor, withFloors, without } from '../engine/floor.js';
import { createArms } from './arms.js';
import { cutHole } from './cut.js';
import { createLadders } from './ladders.js';
import { createQuarters } from './quarters.js';
import { createDoors } from './doors.js';
import { createBoard, createBoat, createDeskThings, createItems } from './props.js';

const [AX, , AZ] = PLATFORM_AT, AREA = { minX: AX + 12, maxX: AX + 30, minZ: AZ - 15, maxZ: AZ + 15 };
const FIGURES = { saar: 'pf-crew-control-1', vild: 'pf-crew-rigger-1', rand: 'pf-crew-mechanic' }; // the simulator's people who play
const from = (x, y, z) => [AX + x, y, AZ + z];
export const PLACE = {
  overview: { pos: from(-24, -11, -40), target: from(-5, 1, 0) }, portrait: { pos: from(-30, -14, -48), target: from(1, -9, -4) },
  startWalk: { x: AX - 3.6, y: -17.6, z: AZ - 14, yaw: -1.57 }, floor: SEA_LEVEL, far: 420, shadow: { half: 58, x: AX - 4, y: 4, z: AZ }, heightAt: () => SEA_LEVEL + 1.4,
  reach: { minX: AX - 140, maxX: AX + 120, minZ: AZ - 120, maxZ: AZ + 180, minY: SEA_LEVEL, maxY: 60 },
};

export function createWorld(shell, { files, tracker, episode, words, onStage, reduced = false }) {
  const { scene, camera, director, surface, tier, hemi, sun, sky } = shell;
  const root = new THREE.Group(), deck = new THREE.Group();
  root.name = 'outbreak';
  root.position.set(...PLATFORM_AT);
  root.add(deck);
  const kits = {}, eye = new THREE.Vector3(), ahead = new THREE.Vector3(), aim = new THREE.Vector3(), black = new THREE.Color(0x010203);
  let left = false, platform = null, sea = null, quarters = null, doors = null, items = null, board = null, boat = null, shade = null, cord = null, floor = null, decks = null, ladders = null, arms = null, steel = null;
  let state = null, inside = false, lights = '', shut = '', torchNow = 0, first = true;
  // one light for the torch; it stays in the scene and only changes its strength, so that no shader is built again
  const torch = new THREE.SpotLight(0xfff0d2, 0, 26, 0.5, 0.62, 1.35);
  setSea(SEA_LEVEL);

  const text = (buf) => JSON.parse(new TextDecoder().decode(buf));
  async function build() {
    const get = (list) => Promise.all(list.map((f) => files.bytes(f)));
    const [kitBytes, parts] = await Promise.all([get(FILES.kits), get(FILES.platform)]);
    await tracker.run('build', async () => {
      const [offshore, detail, crew] = await Promise.all(FILES.kits.map((f, i) => files.model(f, kitBytes[i])));
      for (const s of [offshore.scene, detail.scene]) shell.upgradeMaterials(s);
      Object.assign(kits, { offshore: offshore.scene, detail: detail.scene, crew: crew.scene });
      const layout = text(parts[FILES.platform.findIndex((f) => /layout/.test(f))]);
      surface.add(root, torch, torch.target);
      makeGame(layout);
      sea = createSea({ level: SEA_LEVEL, detail: tier.scenery, sky: sky.uniforms, posts: PLATFORM_POSTS });
      sea.group.visible = false;
      surface.add(sea.group);
      root.visible = false;
      platform = createPlatform(shell, { files, kits: () => kits });
      platform.show(false, true); // hidden until everything stands
      await platform.build(parts);
      platform.group.traverse((o) => { if (o.isMesh && /^rooms__/.test(o.name)) o.castShadow = false; });
      makeLadders();
      shell.refreshTime();
      await shell.compile(root);
      await shell.compile(sea.group);
      platform.show(true, false);
      platform.group.visible = false;
      quarters.group.visible = true;
      await shell.reveal([platform.group, sea.group, root], true);
      quarters.group.visible = false;
    });
  }
  function makeGame(layout) {
    steel = new THREE.MeshStandardMaterial({ name: 'Outbreak_Steel', vertexColors: true, roughness: 0.78, metalness: 0.05 });
    const inDoors = episode.doors.filter((d) => d.zone === 'quarters');
    quarters = createQuarters({ plan: episode.plan, doors: inDoors, spaces: episode.spaces.filter((p) => p.zone === 'quarters'), material: steel });
    quarters.sign(words);
    floor = makeFloor(episode.plan, inDoors);
    floor.minX += AX;
    floor.minZ += AZ;
    doors = { quarters: createDoors(inDoors, steel), deck: createDoors(episode.doors.filter((d) => d.zone === 'deck'), steel) };
    items = createItems(steel);
    // the one in the corridor: a jacket without a tag and the cord of a headset
    shade = createCrew(kits.crew, layout.crewPivots, [{ id: 'shade', anim: 'idle', place: [0, -500, 0], cloth: [0.075, 0.085, 0.09] }], { shadows: false });
    shade.material.color.setRGB(0.17, 0.19, 0.2); // hardly more than an outline
    cord = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.011, 5, 14).rotateX(1.25), steel.clone());
    Object.assign(cord.material, { name: 'Outbreak_Cord', vertexColors: false });
    cord.material.color.set(0xd8d2c0);
    quarters.group.add(doors.quarters.mesh, shade.group, cord, ...items.meshes);
    board = createBoard(episode.crew);
    boat = createBoat(steel, SEA_LEVEL);
    deck.add(doors.deck.mesh, createDeskThings(steel), board.mesh, boat.group);
    root.add(quarters.group);
    root.traverse((o) => { if (o.isMesh) { o.castShadow = false; if (o.material.isMeshStandardMaterial) { o.receiveShadow = false; applyWorldFx(o.material); } } });
  }

  /** Ladders and what belongs to them; the platform was built for this visit, so its own copy may be cut. */
  function makeLadders() {
    const parts = [];
    let grating = steel;
    platform.group.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && o.geometry.index) { parts.push(o); if (o.name === 'decks__Grating') grating = o.material; } });
    ladders = createLadders({ ladders: episode.ladders.map(makeLadder), floors: episode.floors, materials: { steel, grating } });
    for (const box of ladders.holes) if (!cutHole(parts, box)) shell.diag.optionalErrors = [...(shell.diag.optionalErrors || []), 'outbreak: nothing to cut at ' + box[0].join()];
    ladders.group.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
    ladders.update(() => false);
    deck.add(ladders.group);
    arms = createArms(steel);
    surface.add(arms.group);
    decks = withFloors(platform.nav, episode.floors.map((f) => ({ ...f, ...(f.ring ? { at: [f.at[0] + AX, f.at[1] + AZ] } : { x: f.x.map((v) => v + AX), z: f.z.map((v) => v + AZ) }) })));
  }

  // ------------------------------------------------------------------ what follows the state
  const open = (id) => state.doors[id].state === 'open', hatch = (l) => Boolean(state.flags[l.needs]);
  /** The walking grid of the zone without its closed doors. */
  function grid() {
    const closed = episode.doors.filter((d) => d.zone === state.zone && !open(d.id)), here = episode.ladders.filter((l) => l.zone === state.zone), key = state.zone + closed.map((d) => d.id).join() + here.filter((l) => l.hatch && hatch(l)).map((l) => l.id).join();
    if (key === shut) return;
    shut = key;
    director.setGrid(without(inside ? floor : decks, [...closed.map((d) => doorBox(d, [AX, AZ])), ...ladderBoxes(here, hatch, [AX, AZ])]));
    ladders.update(hatch);
  }
  function lamps() {
    const mode = !inside ? 'deck' : !state.flags.dark ? 'all' : state.power.light ? 'hall' : 'none';
    if (mode === lights) return;
    lights = mode;
    const { lamps: list, area } = mode === 'deck' ? platform.lamps : { lamps: quarters.light(mode).map((l) => ({ ...l, pos: [l.pos[0] + AX, l.pos[1], l.pos[2] + AZ] })), area: AREA };
    clearPools();
    createPoolTexture(list, area);
    shell.refreshTime();
  }
  function people() {
    for (const p of platform.figures) { p.route = null; p.pos.y = -500; }
    if (inside) return;
    for (const f of episode.people) {
      if (f.zone !== state.zone || !holdsNow(f)) continue;
      const p = platform.figures.find((x) => x.id === FIGURES[f.id]);
      p.pos.set(...f.at);
      p.yaw = f.yaw;
      p.anim = f.anim;
    }
  }
  let holdsNow = () => true;
  const world = {
    place: PLACE, surfaces: ['paint', 'floor', 'grating'],
    async load() {
      try { await build(); } catch (e) {
        if (left) return false;
        shell.diag.loadError = String((e && e.message) || e);
        return false;
      }
      if (left) return false;
      shell.arrive(tracker);
      shell.ready();
      onStage(stage);
      later();
      return true;
    },
    applyTime(s) {
      if (!sea) return;
      platform.applyTime(s);
      sea.applyTime(s, false);
      if (inside) {
        // no moon and no sky in here: what the lamps do not reach stays dark
        const lit = lights === 'all' ? 0.5 : lights === 'hall' ? 0.3 : 0.12;
        sun.intensity = 0;
        hemi.color.setRGB(0.6, 0.72, 0.86);
        hemi.groundColor.setRGB(0.3, 0.32, 0.34);
        hemi.intensity = tier.lamps ? lit : lit * 1.8;
        scene.environmentIntensity = 0.02;
        scene.fog.color.copy(black);
        Object.assign(scene.fog, { near: 5, far: 34 });
      } else hemi.intensity += (state ? 0.3 : 0.9) * s.stars; // the start page shows the platform from afar
    },
    after(view, dt, clock) {
      if (!sea) return;
      camera.getWorldDirection(ahead);
      // the torch is in the hand: a little to the right and below, and it follows a turn a moment later
      eye.set(0.24, -0.26, 0.05).applyQuaternion(camera.quaternion).add(camera.position);
      if (first) aim.copy(ahead); else aim.lerp(ahead, 1 - Math.exp(-dt * 11));
      first = false;
      torch.position.copy(eye);
      torch.target.position.copy(eye).addScaledVector(aim, 8);
      const on = state && state.torch.on ? 0.3 + 0.7 * Math.min(1, state.torch.charge * 2.2) : 0;
      const weak = on && !reduced && state.torch.charge < 0.18 ? 0.75 + 0.25 * Math.sin(clock * 23) * Math.sin(clock * 5.7) : 1;
      torchNow += (on * weak - torchNow) * Math.min(1, dt * 18);
      torch.intensity = torchNow * 15;
      if (!inside) { sea.update(clock); platform.after(dt, clock); platform.rest(clock); boat.update(dt, clock); }
      if (!state) return;
      doors[state.zone].update(dt, open);
      const w = director.walker, c = w && w.ride;
      arms.update(c && !director.third ? limbs(c) : null, c && c.ladder, w, c ? c.grip : 0);
      if (inside) {
        const t = state.threat, there = t.mode !== 'away', p = shade.people[0], moved = Math.abs(t.moved - p.dist0);
        const walks = moved > 1e-4;
        p.dist0 = t.moved;
        p.dist = t.moved * 0.9 + (Math.sin(t.moved * 3.4) > 0 ? 0.12 : 0); // one foot drags
        p.anim = walks ? 'walk' : 'idle';
        p.pos.set(t.x, there ? 7 : -500, t.z);
        p.yaw = t.yaw;
        shade.update(clock, dt);
        cord.position.set(t.x + Math.sin(t.yaw) * 0.03, there ? 8.45 : -500, t.z + Math.cos(t.yaw) * 0.03);
        cord.rotation.y = t.yaw;
      }
    },
    resize(h) { if (platform) platform.resize(h); },
    dispose() { left = true; scene.background = null; sky.mesh.visible = true; if (platform) platform.show(false, false); },
    get nav() { return platform && platform.nav; }, people: null,
  };
  /** Pictures of the surfaces, the sky and the detailed figure; the game is played without them if they fail. */
  async function later() {
    const quiet = async (fn) => { try { if (!left) await fn(); } catch (e) { if (!left) shell.diag.optionalErrors = [...(shell.diag.optionalErrors || []), String((e && e.message) || e)].slice(-8); } };
    await Promise.all([
      quiet(async () => { await shell.loadSky(files); if (!left) { sea.setSky(sky.uniforms.map.value); shell.refreshTime(); } }),
      ...FILES.later.filter((f) => f.startsWith('textures/')).map((f) => quiet(() => files.picture(f.slice(9, -4)))),
    ]);
    if (tier.people) await quiet(async () => { const m = (await files.model(FILES.figure)).scene; if (!left) await platform.hero(m); });
    if (!left) { shell.diag.assets = 'ready'; shell.redrawShadows(); }
  }

  /** What the game may do with the stage. */
  const stage = {
    /** Everything that depends on the state; cheap when nothing has changed. at: { at, yaw } puts the player there. */
    show(next, holds, at = null) {
      if (!state) lights = ''; // the start page is lit a little more
      state = next;
      holdsNow = (f) => holds(f.when, state);
      const was = inside;
      inside = state.zone === 'quarters';
      if (was !== inside || at) {
        quarters.group.visible = inside;
        deck.visible = !inside;
        platform.group.visible = sea.group.visible = !inside;
        sky.mesh.visible = !inside;
        scene.background = inside ? black : null;
        doors[state.zone].update(0, open);
      }
      lamps();
      grid();
      people();
      items.update(state);
      if (at) {
        shade.people[0].dist0 = state.threat.moved;
        director.enterWalk({ x: at.at[0] + AX, y: at.at[1], z: at.at[2] + AZ, yaw: at.yaw, faceItem: true });
        first = true;
        shell.redrawShadows();
      }
    },
    board: (marks, more) => board.draw(marks, more),
    words: (w) => quarters.sign(w),
    boat: (go) => (go ? boat.go() : boat.stop()),
    /** Where the player stands, as the rules count. */
    player() { const w = director.walker; return w ? { x: w.x - AX, y: w.y, z: w.z - AZ, yaw: w.yaw } : null; },
    /** Puts the player on a ladder; the walking of the simulator goes on when they have left it. end: 'foot' | 'top' */
    climb(id, end) {
      const d = episode.ladders.find((l) => l.id === id), move = ([x, z]) => [x + AX, z + AZ];
      startClimb(director.walker, makeLadder({ ...d, foot: [d.foot[0] + AX, d.foot[1], d.foot[2] + AZ], ...(d.land ? { land: move(d.land) } : {}) }), end);
    },
    get climbing() { return Boolean(director.walker && director.walker.ride); },
    /** Into a hiding place and out again: the walker itself is put there. */
    peek(at, yaw) { const w = director.walker; Object.assign(w, { x: at[0] + AX, y: at[1] + 0.35 - 1.68, z: at[2] + AZ, yaw, pitch: 0, vx: 0, vz: 0 }); },
    stand(at, yaw) { const w = director.walker; Object.assign(w, { x: at[0] + AX, y: at[1], z: at[2] + AZ, yaw, vx: 0, vz: 0 }); },
    /** A box around something, for the highlight of the simulator. */
    bounds: (at, half) => [[at[0] + AX - half[0], at[1] - half[1], at[2] + AZ - half[2]], [at[0] + AX + half[0], at[1] + half[1], at[2] + AZ + half[2]]],
    get inside() { return inside; },
  };
  return world;
}
