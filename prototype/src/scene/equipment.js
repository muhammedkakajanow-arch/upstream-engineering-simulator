// Detailed machines near the camera (ROADMAP 1e.4). Each public/assets3d/equipment/<id>.glb stands
// exactly where its simple twin stands; its <id>.json lists the moving parts, the label anchors and
// which simple parts it replaces. Machines are fetched after everything else, shown by distance and
// budget, and driven either by the circulation model or by a running lesson (src/ops).
// Presentation only: positions and angles are read from the model state, never computed back.
// ILLUSTRATIVE (Class C).
import * as THREE from 'three';

export const EQUIPMENT = ['drill_floor', 'mud_pump', 'shale_shaker', 'drawworks', 'top_drive', 'bop_stack', 'standpipe_manifold', 'tank_fittings', 'mixing_hopper', 'hydrocyclones', 'centrifuge', 'pit_panel', 'hopper_panel', 'shaker_panel', 'choke_manifold', 'choke_panel', 'accumulator', 'crown_block', 'pump_control', 'cone_panel', 'bowl_panel', 'driller_desk', 'pipe_panel', 'bop_cut', 'genset', 'switchboard'];
/** Only at sea: a cabinet on the platform and what hangs in it (./carryBinding.js). */
export const CARRIED = ['crane_station', 'crane_unit'];
/** Only on the production platform (1h.7d, 1h.7f): the test separator, the export pumps and the oil meters with their panels, alarm and fire water, the board of the muster area and the lifeboat, what stands beside the helideck (./offshore/platform.js). */
export const ON_PLATFORM = ['test_separator', 'separator_panel', 'export_pump', 'pump_post', 'meter_skid', 'meter_panel', 'compressor', 'compressor_panel', 'cooler_fans', 'well_panel', 'well_tree', 'well_manifold', 'safety_panel', 'fire_pump_panel', 'fire_pump', 'deluge', 'muster_board', 'boat_station', 'helideck_gear', 'deck_panel'];
/** At sea: comes only when its exercise begins, for nothing shows it before (./offshore/deckLesson.js). */
export const ON_DEMAND = ['helicopter'];

/** Distance (m) from a point to a box [[x, y, z], [x, y, z]]; 0 inside. */
export function boxDistance(p, b, lift = 0) {
  const d = [0, 1, 2].map((i) => Math.max(b[0][i] + (i === 1 ? lift : 0) - p[i], 0, p[i] - b[1][i] - (i === 1 ? lift : 0)));
  return Math.hypot(...d);
}

/**
 * Which detailed machines to show. list: [{ key, dist, shown, pinned }]. A machine that is already
 * shown stays a little longer (15 %), so that nothing flickers at the border. free: a set that has
 * no simple twin (the tools on the drill floor); it is shown when near and takes no one's place.
 */
export function chooseCloseups(list, { count, dist }) {
  const want = list.filter((x) => x.pinned || x.dist < dist * (x.shown ? 1.15 : 1));
  want.sort((a, b) => Number(b.pinned || false) - Number(a.pinned || false) || a.dist * (a.shown ? 0.87 : 1) - b.dist * (b.shown ? 0.87 : 1));
  let used = 0;
  return want.filter((x) => x.free || (used += 1) <= count || x.pinned).map((x) => x.key);
}

/** Angle or offset of a move for a value of 0..1 (closed / low first); without a range the value itself. */
export const moveValue = (move, v) => (move.range ? move.range[0] + (move.range[1] - move.range[0]) * Math.max(0, Math.min(1, v)) : v);
const SLIDES = new Set(['slide', 'shake']);

/** places: { id: [{ offset, replaces }] } where the machines stand on another rig than the one in their files; turned: it stands the other way round there. */
export function createEquipment({ files, parent, prepare, compile, far, getTopDrive, places: elsewhere = {}, deferred = false, onShown = () => {} }) {
  const kinds = new Map(); // id -> { info, scene, promise }
  const places = []; // { key, id, info, group, moves, bounds, replaces, drive }
  const stageOnly = new Map(); // models with their own stage (cutaway blowout preventer)
  const axis = new THREE.Vector3(), turn = new THREE.Quaternion();
  let active = new Set();
  let pinned = new Set();
  let open = []; // walls taken away while a lesson looks inside

  /** A lamp shines by itself, each machine its own: the material of the model with a light that can be dimmed. */
  function glowOf(objs) {
    const out = [];
    for (const { obj } of objs) obj.traverse((o) => {
      if (!o.isMesh) return;
      const from = o.material;
      o.material = from.clone();
      Object.assign(o.material, { onBeforeCompile: from.onBeforeCompile, customProgramCacheKey: from.customProgramCacheKey, emissiveIntensity: 0 });
      o.material.emissive.copy(from.color);
      out.push(o.material);
    });
    return out;
  }
  function movesOf(info, root) {
    const byName = new Map();
    root.traverse((o) => byName.set(o.name, o));
    const moves = Object.fromEntries(Object.entries(info.moves).map(([name, m]) => [name, { ...m, name, objs: (m.nodes || []).map((n) => byName.get(n)).filter(Boolean).map((obj) => ({ obj, pos: obj.position.clone(), quat: obj.quaternion.clone() })), at: null }]));
    for (const m of Object.values(moves)) if (m.kind === 'lamp') m.glow = glowOf(m.objs);
    return moves;
  }
  /** Puts one move to an absolute angle (rad) or offset (m) from the pose in the file. */
  function set(move, value) {
    if (!move || move.at === value) return;
    move.at = value;
    if (move.kind === 'lamp') { for (const m of move.glow) m.emissiveIntensity = 1.3 * value; return; }
    axis.fromArray(move.axis);
    for (const o of move.objs) {
      if (SLIDES.has(move.kind)) o.obj.position.copy(o.pos).addScaledVector(axis, value);
      else o.obj.quaternion.copy(o.quat).multiply(turn.setFromAxisAngle(axis, value));
    }
  }

  async function build(id) {
    const [glb, json] = await Promise.all(['.glb', '.json'].map((e) => files.bytes('equipment/' + id + e)));
    const info = JSON.parse(new TextDecoder().decode(json));
    const scene = (await files.model('equipment/' + id + '.glb', glb)).scene;
    prepare(scene);
    (elsewhere[id] || info.places).forEach((p, i) => {
      const group = new THREE.Group();
      group.name = 'close_' + id + (i ? '_' + (i + 1) : '');
      group.add(i ? scene.clone(true) : scene);
      group.visible = false;
      const place = { key: id + '#' + i, id, index: i, info, group, moves: movesOf(info, group), replaces: p.replaces, state: {}, offset: p.offset };
      if (!p.offset) { stageOnly.set(id, place); return; }
      group.position.fromArray(p.offset);
      if (p.turned) group.rotation.y = Math.PI;
      const box = p.turned ? [0, 1].map((n) => info.bounds[n].map((v, k) => (k === 1 ? v : -info.bounds[1 - n][k]))) : info.bounds;
      place.bounds = box.map((c) => c.map((v, k) => v + p.offset[k]));
      place.moving = p.replaces.includes('top_drive'); // hangs on the traveling block
      (place.moving ? getTopDrive() : parent).add(group);
      places.push(place);
    });
    await compile(scene);
    return info;
  }
  /** Fetches one machine; safe to call again, also after a failure. */
  function load(id) {
    if (!kinds.has(id)) kinds.set(id, build(id).catch((e) => { kinds.delete(id); throw e; }));
    return kinds.get(id);
  }

  let since = 1, changed = false;
  /** Chooses the machines to show. eye: camera position; budget: { count, dist }. */
  function select(eye, budget, dt) {
    since += dt;
    if (since < 0.2) return;
    since = 0;
    const lift = (p) => (p.moving ? getTopDrive().position.y : 0);
    const keys = new Set(chooseCloseups(places.map((p) => ({ key: p.key, dist: boxDistance([eye.x, eye.y, eye.z], p.bounds, lift(p)), shown: active.has(p.key), pinned: pinned.has(p.key), free: p.replaces.length === 0 })), budget));
    if (!changed && keys.size === active.size && [...keys].every((k) => active.has(k))) return;
    changed = false;
    active = keys;
    const gone = [...open];
    for (const p of places) {
      p.group.visible = active.has(p.key);
      if (p.group.visible) gone.push(...p.replaces.filter((r) => r !== 'top_drive'));
      if (p.moving) for (const o of getTopDrive().children) if (o !== p.group) o.visible = !p.group.visible;
    }
    far.hide(gone);
    onShown(active);
  }

  return {
    load, select, set,
    async loadAll(ids = EQUIPMENT, each = () => {}) { for (const id of ids) { try { await load(id); } catch (e) { each(e); } } },
    deferred,
    place: (key) => places.find((p) => p.key === key) || null,
    get shown() { return places.filter((p) => active.has(p.key)); },
    stage: (id) => stageOnly.get(id) || null,
    /** Keeps machines on the screen while someone works with them, whatever the distance. */
    pin(keys) { pinned = new Set(keys); since = 1; },
    /** Takes walls away (node groups `cover_...`), so that a lesson can look inside; an empty list puts them back. */
    uncover(names) { open = names; changed = true; since = 1; },
    info: (id) => { const p = places.find((x) => x.id === id) || stageOnly.get(id); return p ? p.info : null; },
    stats: () => ({ loaded: kinds.size, shown: [...active] }),
  };
}
