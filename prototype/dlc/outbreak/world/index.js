// The stage of the game: the simulator's platform at night, and the floor of the quarters (world/quarters.js).
// It is handed to the simulator as a guest world (src/scene/shell.js) and only shows the state of the
// rules; nothing is decided here. The rules count from the middle of the platform, the stage adds
// PLATFORM_AT. ILLUSTRATIVE (Class C) scenery, fiction.
import * as THREE from 'three';
import {
  FILES, PLATFORM_AREA, PLATFORM_AT, PLATFORM_POSTS, SEA_LEVEL, applyWorldFx, clearPools, createPlatform, createPoolTexture, createSea, fetchOwn, limbs, makeLadder, setSea, startClimb,
} from '../host.js';
import { pick } from '../engine/rules.js';
import { blocked, doorBox, doorWidth, ladderBoxes, makeFloor, solidBox, withFloors, without } from '../engine/floor.js';
import { buildDecks } from '../place/build.js';
import { cutHole } from './cut.js';
import { createLadders } from './ladders.js';
import { createPeople, readPictures } from './people.js';
import { createPlace, readAir } from './place.js';
import { createQuarters, wallPieces } from './quarters.js';
import { createDecks } from './deck.js';
import { createDoors } from './doors.js';
import { createBoat } from './boat.js';
import { createBlanket, createBoard, createItems } from './props.js';

const [AX, , AZ] = PLATFORM_AT;
/** Light that comes from nowhere in the rooms: the eye gets used to the dark. */
const FAINT = 0.05;
const from = (x, y, z) => [AX + x, y, AZ + z];
export const PLACE = {
  overview: { pos: from(-24, -11, -40), target: from(-5, 1, 0) }, portrait: { pos: from(-30, -14, -48), target: from(1, -9, -4) },
  startWalk: { x: AX - 3.6, y: -17.6, z: AZ - 14, yaw: -1.57 }, floor: SEA_LEVEL, far: 420, shadow: { half: 58, x: AX - 4, y: 4, z: AZ }, heightAt: () => SEA_LEVEL + 1.4,
  reach: { minX: AX - 140, maxX: AX + 120, minZ: AZ - 120, maxZ: AZ + 180, minY: SEA_LEVEL, maxY: 60 },
};

/** pack: everything that belongs to one place (content/levels.js): its rooms, what lies around, looks, light. stories: the episodes that are played in it. */
export function createWorld(shell, { files, tracker, pack, episode, stories = [episode], words, onStage, reduced = false, realism = null }) {
  const { scene, camera, director, surface, tier, hemi, sun, sky } = shell;
  const root = new THREE.Group(), deck = new THREE.Group();
  root.name = 'outbreak';
  root.position.set(...PLATFORM_AT);
  root.add(deck);
  const kits = {}, eye = new THREE.Vector3(), ahead = new THREE.Vector3(), aim = new THREE.Vector3(), black = new THREE.Color(0x010203);
  let left = false, platform = null, sea = null, quarters = null, place = null, dressing = null, doors = null, items = null, board = null, boat = null, blanket = null, cast = null, floor = null, decks = null, ladders = null, steel = null, walls = [];
  let state = null, inside = false, lights = '', shut = '', solids = [], torchNow = 0, first = true, moves = {}, lens = null;
  // one light for the torch; it stays in the scene and only changes its strength, so that no shader is built again
  const torch = new THREE.SpotLight(0xfff0d2, 0, 26, 0.5, 0.62, 1.0);
  setSea(SEA_LEVEL);

  const text = (buf) => JSON.parse(new TextDecoder().decode(buf));
  async function build() {
    const get = (list) => Promise.all(list.map((f) => files.bytes(f)));
    if (realism) { await realism.load(); shell.diag.realism = realism.info; files = realism.files(files); }
    const [kitBytes, parts, buffer, colour, relief, masks, light, air] = await Promise.all([get(FILES.kits), get(FILES.platform), ...['buffer', 'colour', 'relief', 'masks', pack.LIGHT, pack.AIR].map((k) => fetchOwn(k, tracker))]);
    const here = () => { if (left) throw new Error('left'); };
    here();
    await tracker.run('build', async () => {
      const [offshore, detail, crew] = await Promise.all(FILES.kits.map((f, i) => files.model(f, kitBytes[i])));
      for (const s of [offshore.scene, detail.scene]) shell.upgradeMaterials(s);
      Object.assign(kits, { offshore: offshore.scene, detail: detail.scene, crew: crew.scene });
      surface.add(root, torch, torch.target);
      const pictures = await readPictures({ colour, relief, masks }), sheet = await createImageBitmap(new Blob([light], { type: 'image/webp' }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
      here(); // whoever left in the meantime has been cleaned up after: nothing new may be made
      makeGame(buffer, pictures, { light: sheet, air: readAir(air) });
      sea = createSea({ level: SEA_LEVEL, detail: tier.scenery, sky: sky.uniforms, posts: PLATFORM_POSTS });
      sea.group.visible = false;
      surface.add(sea.group);
      root.visible = false;
      platform = createPlatform(realism ? realism.shell(shell) : shell, { files, kits: () => kits });
      platform.show(false, true); // hidden until everything stands
      await platform.build(parts);
      here();
      platform.group.traverse((o) => { if (o.isMesh && /^rooms__/.test(o.name)) o.castShadow = false; if (o.name === 'crew') o.visible = false; }); // the game has people of its own
      makeLadders();
      if (realism) await realism.dress({ platform: platform.group, rooms: place.group, sky: sky.uniforms, power: (k = 1) => place.now(k) });
      shell.refreshTime();
      await shell.compile(root);
      here();
      await shell.compile(sea.group);
      here();
      platform.show(true, false);
      platform.group.visible = false;
      quarters.group.visible = true;
      place.show();
      await shell.reveal([platform.group, sea.group, root], true);
      quarters.group.visible = false;
    });
  }
  function makeGame(buffer, pictures, baked) {
    steel = new THREE.MeshStandardMaterial({ name: 'Outbreak_Steel', vertexColors: true, roughness: 0.78, metalness: 0.05 });
    const inDoors = episode.doors.filter((d) => d.zone === 'quarters');
    place = createPlace({ ...baked, content: pack, episode, renderer: shell.renderer, tierName: shell.tierName, origin: PLATFORM_AT, fx: applyWorldFx });
    quarters = createQuarters({ episode, place, content: pack, material: steel, fx: applyWorldFx });
    const loose = buildDecks(pack.DECKS);
    dressing = createDecks({ built: loose, place, content: pack, tierName: shell.tierName, fx: applyWorldFx });
    solids = [...place.solids, ...loose.flatMap((d) => d.solids)];
    for (const s of [quarters, dressing]) s.sign(words);
    floor = makeFloor(episode.plan, inDoors);
    floor.minX += AX;
    floor.minZ += AZ;
    doors = { quarters: quarters.leaves, deck: createDoors(episode.doors.filter((d) => d.zone === 'deck'), steel) };
    items = createItems(steel, stories, pack.ITEMS);
    walls = [...wallPieces(episode.plan, inDoors).map(([axis, at, a, b, lo, hi]) => (axis === 'x' ? [[a, lo, at - 0.09], [b, hi, at + 0.09]] : [[at - 0.09, lo, a], [at + 0.09, hi, b]])),
      ...episode.plan.boxes.filter((b) => b.y + b.h > 1.4).map((b) => [[b.x[0], episode.plan.floor.y + b.y, b.z[0]], [b.x[1], episode.plan.floor.y + b.y + b.h, b.z[1]]])];
    cast = createPeople({ episode, looks: pack.LOOKS, buffer, pictures, material: steel, tier, tierName: shell.tierName, fx: lit, extra: realism && realism.people });
    root.add(cast.group);
    const bed = pack.BLANKET;
    if (bed) quarters.group.add(blanket = createBlanket({ ...bed, points: cast.pointsOf(bed.who) }, steel));
    quarters.group.add(...items.meshes, items.dust);
    if (items.outside.length) deck.add(...items.outside);
    if (pack.BOARD) deck.add((board = createBoard(episode.crew, pack.BOARD)).mesh);
    boat = createBoat(steel, SEA_LEVEL);
    deck.add(doors.deck.mesh, boat.group, dressing.group);
    root.add(place.group, quarters.group);
    root.traverse((o) => { if (o.isMesh) { o.castShadow = false; if (o.material.isMeshStandardMaterial) { o.receiveShadow = false; applyWorldFx(o.material); place.lightUp(o.material); } } });
    place.paint();
  }

  /** The lamps of the simulator shine on the people, but the mark around a door or a ladder does not colour a hand that takes it. */
  const never = { fxSelMin: { value: new THREE.Vector3(1, 1, 1) }, fxSelMax: { value: new THREE.Vector3(-1, -1, -1) } };
  function lit(material) {
    material.userData.noGrowth = true;
    applyWorldFx(material);
    const patch = material.onBeforeCompile;
    material.onBeforeCompile = (shader, renderer) => { patch.call(material, shader, renderer); Object.assign(shader.uniforms, never); };
    place.lightUp(material);
  }

  /** Ladders and what belongs to them; the platform was built for this visit, so its own copy may be cut. */
  function makeLadders() {
    const parts = [];
    let grating = steel;
    platform.group.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && o.geometry.index) { parts.push(o); if (o.name === 'decks__Grating') grating = o.material; } });
    ladders = createLadders({ ladders: episode.ladders.map(makeLadder), floors: episode.floors, materials: { steel, grating } });
    for (const box of [...ladders.holes, ...pack.CUTS]) if (!cutHole(parts, box)) shell.diag.optionalErrors = [...(shell.diag.optionalErrors || []), 'outbreak: nothing to cut at ' + box[0].join()];
    ladders.group.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
    ladders.update(() => false);
    deck.add(ladders.group);
    decks = without(withFloors(platform.nav, episode.floors.map((f) => ({ ...f, ...(f.ring ? { at: [f.at[0] + AX, f.at[1] + AZ] } : { x: f.x.map((v) => v + AX), z: f.z.map((v) => v + AZ) }) }))), solids.map((b) => solidBox(b, [AX, AZ])));
  }

  // ------------------------------------------------------------------ what follows the state
  const open = (id) => state.doors[id].state === 'open', hatch = (l) => !l.needs || Boolean(state.flags[l.needs]);
  /** The walking grid of the zone without its closed doors. */
  function grid() {
    const closed = episode.doors.filter((d) => d.zone === state.zone && !open(d.id)), here = episode.ladders.filter((l) => l.zone === state.zone), key = state.zone + closed.map((d) => d.id).join() + here.filter((l) => l.hatch && hatch(l)).map((l) => l.id).join();
    if (key === shut) return;
    shut = key;
    director.setGrid(without(state.zone === 'quarters' ? floor : decks, [...closed.map((d) => doorBox(d, [AX, AZ])), ...ladderBoxes(here, hatch, [AX, AZ])]));
    ladders.update(hatch);
  }
  function lamps() {
    const mode = !inside ? 'deck' : pick(episode.lamps, state);
    for (const p of episode.spots) if (p.takes && state.zone === p.zone) place.take(p.takes, state.done.includes(p.id));
    place.follow(state.flags, pick(episode.mess, state));
    dressing.follow(state.flags);
    if (mode === lights) return;
    lights = mode;
    clearPools();
    place.light(mode);
    if (!inside) createPoolTexture(platform.lamps.lamps, platform.lamps.area);
    shell.refreshTime();
  }
  /** Nothing stands between the player's head and a camera behind them. */
  function clearAt(x, y, z) {
    const w = director.walker, a = [w.x, w.eyeY, w.z], b = [x, y, z];
    if (!inside) { for (let i = 1; i <= 8; i++) if (!platform.clearAt(...a.map((v, k) => v + ((b[k] - v) * i) / 8))) return false; return true; }
    const { y: low, height } = episode.plan.floor, move = (p) => [p[0] - AX, p[1], p[2] - AZ];
    if (y > low + height - 0.12 || y < low + 0.15) return false;
    const shutDoors = episode.doors.filter((d) => d.zone === 'quarters' && !open(d.id)).map((d) => { const { x: [x0, x1], z: [z0, z1] } = doorBox(d); return [[x0, low, z0], [x1, low + 2.1, z1]]; });
    return !blocked([...walls, ...shutDoors], move(a), move(b), 0.12);
  }
  /** The handle of the door at which the one in the corridor stands. */
  function handle() {
    const t = state.threat, d = t.door && !open(t.door) && episode.doors.find((x) => x.id === t.door);
    if (!d) return null;
    const off = doorWidth(d) * 0.39, y = (d.y === undefined ? 7 : d.y) + 1.0;
    return d.side === 'x' ? [d.at[0] + off, y, d.at[1] + Math.sign(t.z - d.at[1]) * 0.09] : [d.at[0] + Math.sign(t.x - d.at[0]) * 0.09, y, d.at[1] + off];
  }
  /** The player as the figures see them. */
  function player() {
    const w = director.walker;
    if (!w || director.mode !== 'walk' || state.watch) return null;
    const cp = Math.cos(w.pitch), dir = [-Math.sin(w.yaw) * cp, Math.sin(w.pitch), -Math.cos(w.yaw) * cp], side = [Math.cos(w.yaw), 0, -Math.sin(w.yaw)], sp = Math.sin(w.pitch);
    const wide = Math.min(0.2, Math.tan((camera.fov * Math.PI) / 360) * camera.aspect * 0.4 * 0.5); // on a narrow screen the hand is nearer to the middle
    return {
      x: w.x - AX, y: w.ride ? w.y : w.eyeY - 1.68, z: w.z - AZ, yaw: w.yaw, pitch: w.pitch, ride: w.ride, limbs: w.ride ? limbs(w.ride) : null, third: director.third, run: moves.run && w.moving, quiet: moves.quiet,
      view: { at: [camera.position.x - AX, camera.position.y, camera.position.z - AZ], dir, side, up: [Math.sin(w.yaw) * sp, cp, Math.cos(w.yaw) * sp], wide },
    };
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
      sea.applyTime(realism ? realism.moonlight(s, sky.uniforms, scene.fog) : s, false);
      if (inside) {
        // no moon and no sky in here: what the lamps do not reach stays dark
        sun.intensity = 0;
        hemi.color.setRGB(0.6, 0.72, 0.86);
        hemi.groundColor.setRGB(0.3, 0.32, 0.34);
        hemi.intensity = FAINT;
        scene.environmentIntensity = 0.02;
        scene.fog.color.copy(black);
        Object.assign(scene.fog, { near: 5, far: 34 });
      } else hemi.intensity += (state ? 0.3 : 0.9) * s.stars; // the start page shows the platform from afar
    },
    after(view, dt, clock) {
      if (!sea) return;
      if (state && cast.sunk > 1e-3 && !director.third && director.mode === 'walk' && !state.watch) camera.position.y -= cast.sunk; // crouching
      const cam = state && state.watch && episode.cams.find((c) => c.id === state.watch);
      if (cam) { // the eye of a camera under the ceiling
        const turn = reduced ? 0 : Math.sin(clock * 0.16) * 0.7, [x, y, z] = cam.look, along = Math.abs(cam.at[0] - x) > Math.abs(cam.at[2] - z);
        camera.position.set(cam.at[0] + AX, cam.at[1], cam.at[2] + AZ);
        camera.lookAt(x + AX + (along ? 0 : turn), y, z + AZ + (along ? turn : 0));
      }
      if (Boolean(cam) !== (lens !== null)) { if (cam) { lens = camera.fov; camera.fov = 74; } else { camera.fov = lens; lens = null; } camera.updateProjectionMatrix(); }
      if (cam) camera.updateMatrixWorld();
      if (realism) realism.frame({ at: director.mode === 'walk' && director.walker ? director.walker : camera.position, inside, open: Boolean(state) && !inside });
      camera.getWorldDirection(ahead);
      // the torch is in the hand: a little to the right and below, and it follows a turn a moment later
      eye.set(0.24, -0.26, 0.05).applyQuaternion(camera.quaternion).add(camera.position);
      if (first) aim.copy(ahead); else aim.lerp(ahead, 1 - Math.exp(-dt * 11));
      first = false;
      torch.position.copy(eye);
      torch.target.position.copy(eye).addScaledVector(aim, 8);
      const on = state && state.torch.on && !cam ? 0.3 + 0.7 * Math.min(1, state.torch.charge * 2.2) : 0;
      const weak = on && !reduced && state.torch.charge < 0.18 ? 0.75 + 0.25 * Math.sin(clock * 23) * Math.sin(clock * 5.7) : 1;
      torchNow += (on * weak - torchNow) * Math.min(1, dt * 18);
      torch.intensity = torchNow * 8.5;
      if (state && director.walker && director.walker.ride) { torch.position.copy(camera.position).addScaledVector(ahead, -0.35); torch.position.y += 0.18; torch.intensity *= 0.45; } // clipped to the shoulder, behind the own hands
      if (!inside) { sea.update(clock); platform.after(dt, clock); platform.rest(clock); boat.update(dt, clock); dressing.update(clock, reduced, camera.position.y); }
      if (!state) return;
      if (inside) {
        items.drift(dt, camera, torchNow);
        quarters.update(dt, { eye: [camera.position.x - AX, camera.position.y, camera.position.z - AZ], open, calm: reduced });
        hemi.intensity = FAINT + 0.09 * torchNow + (cam ? 0.55 : 0); // what the torch throws back from the walls; a camera sees more in the dark
      } else { doors.deck.update(dt, open); place.update(dt, { eye: [camera.position.x - AX, camera.position.y, camera.position.z - AZ], openness: () => 0, calm: reduced }); }
      const who = player(), talk = state.talk && state.talk.node ? { ...state.talk, by: episode.talks[state.talk.id].nodes[state.talk.node].by } : null;
      cast.torch.value = torchNow;
      const zone = inside ? 'quarters' : 'deck';
      cast.update(dt, { state, zone, watched: Boolean(cam), here: (f) => f.zone === zone && holdsNow(f), eye: [camera.position.x - AX, camera.position.y, camera.position.z - AZ], talk, player: who, handle: inside ? handle() : null, move: (p) => [p[0] - AX, p[1], p[2] - AZ], boat: boat && boat.group });
      if (who && who.third && torchNow > 0.01) { const [x, y, z] = cast.lampAt(); torch.position.set(x + AX, y + 0.05, z + AZ); torch.target.position.copy(torch.position).addScaledVector(aim, 8); }
    },
    resize(h) { if (platform) platform.resize(h); },
    dispose() { left = true; if (realism) realism.dispose(); if (lens !== null) { camera.fov = lens; camera.updateProjectionMatrix(); } if (cast) cast.dispose(); if (place) place.dispose(); scene.background = null; sky.mesh.visible = true; if (platform) platform.show(false, false); },
    get nav() { return platform && platform.nav; }, people: null,
  };
  /** Pictures of the surfaces and the sky; the game is played without them if they fail. */
  async function later() {
    const quiet = async (fn) => { try { if (!left) await fn(); } catch (e) { if (!left) shell.diag.optionalErrors = [...(shell.diag.optionalErrors || []), String((e && e.message) || e)].slice(-8); } };
    await Promise.all([
      quiet(async () => { await shell.loadSky(files); if (!left) { sea.setSky(sky.uniforms.map.value); shell.refreshTime(); } }),
      ...FILES.later.filter((f) => f.startsWith('textures/')).map((f) => quiet(() => files.picture(f.slice(9, -5)))),
    ]);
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
      inside = state.zone === 'quarters' || Boolean(state.watch); // or a camera looks in there
      if (was !== inside || at) {
        quarters.group.visible = inside;
        place.inside(inside);
        deck.visible = !inside;
        platform.group.visible = sea.group.visible = !inside;
        sky.mesh.visible = !inside;
        scene.background = inside ? black : null;
        if (!inside) doors.deck.update(0, open);
      }
      lamps();
      if (was !== inside || at) { const p = state.watch ? episode.cams.find((c) => c.id === state.watch).at : at ? at.at : [state.at[0], state.at[1], state.at[2]]; if (inside) quarters.update(0, { eye: p, open, calm: reduced }); else place.update(0, { eye: p, openness: () => 0, calm: reduced }); }
      grid();
      items.update(state);
      if (blanket) { const p = state.people[pack.BLANKET.who]; blanket.visible = !p || p.mode === 'bed'; }
      for (const d of Object.values(doors)) d.wedge(state.wedges);
      if (at) {
        director.clearAt = clearAt;
        director.enterWalk({ x: at.at[0] + AX, y: at.at[1], z: at.at[2] + AZ, yaw: at.yaw, faceItem: true });
        first = true;
        shell.redrawShadows();
      }
    },
    board: (marks, more) => { if (board) board.draw(marks, more); },
    words: (w) => { quarters.sign(w); dressing.sign(w); },
    /** The rooms, for the checks. */
    get place() { return place; },
    /** Somebody pushes against a door. */
    push(id) { for (const d of Object.values(doors)) d.jolt(id); },
    /** The boat: true: it leaves; false: it is away; 'waits': it lies at the jetty; 'off': in sight, out at sea; 'comes': from there to the jetty, share of the time gone. */
    boat: (go, share) => (go === 'waits' ? boat.wait() : go === 'off' ? boat.off() : go === 'comes' ? boat.come(share) : go ? boat.go() : boat.stop()),
    get boatAt() { return boat.group.visible ? boat.group.position.toArray() : null; },
    /** Another story in the same place (content/incident/survival.js): the same rooms, doors and ladders, other people and things. */
    play(ep) { episode = ep; lights = shut = ''; cast.play(ep); for (const e of stories) for (const p of e.spots) if (p.takes) place.take(p.takes, false); },
    /** A cloud of powder between the player and somebody. */
    cloud: (from, to) => items.cloud(from, to),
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
    /** How the player moves now: { run, quiet }. */
    moves(m) { moves = m; },
    /** The player's hand goes to something for a moment. */
    touch: (at, seconds) => cast.touch(at, seconds),
    get people() { return cast; },
  };
  return world;
}
