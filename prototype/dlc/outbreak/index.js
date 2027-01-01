// OUTBREAK: Offshore Incident. An optional survival game inside the Upstream Engineering Simulator
// (ROADMAP, section OUTBREAK). Fiction: no training, no medical information, no safety instruction.
// The simulator calls open(host) after the player has chosen the game and guards every call; see
// src/app/addons.js. Marker for the check of the normal build: USE-OUTBREAK-CONTENT.
//
// This file connects the parts: engine/ decides, world/ shows the place, ui/ shows the page. The
// walking itself is the simulator's.
import { createLoadTracker, fetchWords, FILES, ownTasks, tasksOf } from './host.js';
import { carryOf, isOpen as opens, nextUp, partOf, withPart } from './engine/campaign.js';
import { createGame, readSave } from './engine/game.js';
import { holds, pick } from './engine/rules.js';
import { PACKS, WAYS, wayOf } from './content/levels.js';
import { createWorld } from './world/index.js';
import { createSound } from './sound/index.js';
import { createScene } from './sound/scene.js';
import { createUi } from './ui/index.js';
import { createControls } from './ui/controls.js';
import enUi from './locales/en/ui.json';
import ruUi from './locales/ru/ui.json';

export const MARKER = 'USE-OUTBREAK-CONTENT';
const UI = { en: enUi, ru: ruUi };
const STEP = 1 / 20; // the rules; the picture is as fast as it can be
const turned = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export async function open(host) {
  // the places that have been fetched so far; the one that stands on the stage; the way that is played there
  const packs = {}, tables = {};
  const wordsOf = (k) => tables[k] || (tables[k] = fetchWords(k).catch((e) => { delete tables[k]; throw e; }));
  async function fetchPack(id) {
    if (packs[id]) return packs[id];
    const p = await PACKS[id](), all = await Promise.all(p.WORDS.map(wordsOf));
    const TEXTS = Object.fromEntries(Object.keys(UI).map((l) => [l, p.words(Object.fromEntries(p.WORDS.map((k, i) => [k, all[i][l]])))]));
    return packs[id] || (packs[id] = { ...p, TEXTS });
  }
  let mode = null, episode = null, pack = null, standing = null;
  const words = (m = mode) => { const lang = UI[host.lang()] ? host.lang() : 'en', p = m && packs[wayOf(m).pack]; return { ui: UI[lang], ep: p ? p.TEXTS[lang][m] : null }; };
  const director = host.scene.director, thirdBefore = director.third;
  const sound = createSound(), reduced = host.reducedMotion;
  let air = null;
  const signs = () => ({ place: (r) => words().ep.place[r], sign: (k) => words().ui.sign[k], paper: words().ep.paper });
  let stage = null, game = null, closed = false, playing = false, busy = false, rest = 0, clock = 0, blackUntil = 0, afterDark = null;
  let stride = 0, shadeSteps = 0, watchLeft = 0, watched = null, danger = 0, view = null, target = null, rungs = 0, foot = 1, bell = false, taught = false, behind = false, lies = null, light = null;

  // every way to play has a save and a result of its own (engine/campaign.js)
  const part = (m = mode) => partOf(host.store.read(), wayOf(m)), keep = (more) => host.store.write(withPart(host.store.read(), wayOf(mode), more)), isOpen = (w) => opens(host.store.read(), WAYS, w);
  const episodeOf = (m) => { const p = packs[wayOf(m).pack]; return p && p.EPISODES[m]; };
  const readStore = (m = mode) => { const { save } = part(m), ep = episodeOf(m); return (save && ep && readSave(ep, save)) || null; };
  /** What the start page shows of every way to play. */
  const ways = () => WAYS.map((w) => {
    const s = readStore(w.id), T = words(w.id);
    return { ...w, open: isOpen(w), title: T.ep ? T.ep.title : T.ui.modes[w.id].title, save: s && { place: T.ep.place[s.place] || '', minutes: minutesOf(s), left: s.left }, best: part(w.id).best };
  });
  /** The time of the story. */
  const story = (s) => { const t = episode.begins * 60 + s.minutes * 60 + s.t; return [t / 3600 % 24, t / 60 % 60, t % 60].map((v) => String(Math.floor(v)).padStart(2, '0')).join(':'); };
  const minutesOf = (s) => Math.max(1, Math.round(s.minutes + s.t / 60));
  const setOption = (k, v) => host.store.write({ ...(host.store.read() || {}), [k]: v });
  if ((host.store.read() || {}).sound === false) sound.on = false;
  if ((host.store.read() || {}).voices === false) sound.voices = false;
  behind = Boolean((host.store.read() || {}).behind);

  /** Seen from behind or through the own eyes; from inside a hiding place always through the own eyes. */
  const turnView = () => { behind = !behind; setOption('behind', behind); };
  const paused = () => !playing || busy || Boolean(ui.shown);
  const ui = createUi({
    root: host.root, words, ways, reduced,
    on: {
      start: (m, go) => begin(m, go).catch((e) => { if (!closed) host.fail(e); }), modes: () => { ui.close(); ui.start(); }, aim: (id) => { if (game.aim(id)) events(); }, exit: () => host.exit(), close: () => { ui.close(); controls.release(); },
      pause: () => { if (playing && !busy && !ui.shown) { controls.release(); const s = readStore(); ui.pause({ sound: () => sound.on, voices: () => sound.voices, behind: () => behind, minutes: s ? minutesOf(s) : null }); } },
      notebook: () => { if (playing && !busy && !ui.shown) { controls.release(); ui.notebook(game); } },
      view: () => turnView(),
      sound: () => { sound.on = !sound.on; setOption('sound', sound.on); },
      voices: () => { sound.voices = !sound.voices; setOption('voices', sound.voices); },
      power: (lines) => { if (game.setPower(lines)) { ui.close(); events(); } },
      choose: (id) => { game.choose(id); events(); },
      wake: () => { ui.close(); lift(); },
      line: (n) => say(n.by, n.text || words().ep.say[n.id]),
      alt: () => other(), examine: (id) => { game.examine(id); sound.play('take', here(0.5)); events(); },
      cam: (id) => { if (playing && !busy) { game.watch(id); sound.play('click'); events(); } }, ring: () => { if (playing && !busy && game.ring()) events(); },
    },
  });
  const other = () => { if (!paused() && game && game.useAlt()) events(); }; // the second thing one can do here
  const controls = createControls({
    look: ui.el.look, stick: ui.el.stick, knob: ui.el.knob, buttons: ui.buttons,
    onUse: () => { if (paused() || !game) return; if (!target || target.kind !== 'work' || target.locked) { game.use(); events(); } }, onRelease: () => {},
    onKey(k, n) {
      if (k === 'escape') { if (!ui.shown && game && game.state.watch) { game.watch(null); events(); return; } if (['pause', 'note', 'board', 'power', 'notebook'].includes(ui.shown)) { ui.close(); controls.release(); } else if (!ui.shown) ui.page.querySelector('[data-act="pause"]').click(); return; }
      if (k === 'option') { if (ui.shown === 'talk') ui.option(n); else if (game && game.state.watch && episode.cams[n]) { game.watch(episode.cams[n].id); events(); } return; }
      if (paused()) return;
      if (k === 'alt') other();
      if (game && game.state.watch) return;
      if (k === 'torch') { game.torch(); sound.play('torch'); }
      if (k === 'view') turnView();
      if (k === 'notebook') { controls.release(); ui.notebook(game); }
    },
  });
  const stopLang = host.onLang(() => { ui.words(); if (stage) stage.words(signs()); });
  if (window.__USE_APP) window.__USE_APP.outbreak = { ui, sound, director, get game() { return game; }, get stage() { return stage; }, put: (at, yaw) => { Object.assign(game.state, { at: [...at], yaw }); stage.show(game.state, holds, { at, yaw }); } }; // only with ?debug, for the checks
  const awake = () => { if (document.hidden) sound.pause(); else sound.resume(); };
  document.addEventListener('visibilitychange', awake);

  // ------------------------------------------------------------------ the course of the game
  async function begin(way, go) {
    sound.start();
    sound.resume();
    if (wayOf(way).pack !== standing && !await build(way)) return; // somebody has left meanwhile
    mode = way;
    episode = pack.EPISODES[mode];
    const save = go ? readStore(mode) : null;
    air = createScene(episode, pack.SOUND);
    stage.play(episode);
    game = createGame(episode, save, carryOf(host.store.read(), WAYS, wayOf(mode)));
    if (!save) keep({ save: null });
    ui.close();
    lift();
    afterDark = null;
    view = target = null;
    ui.hush();
    ui.cams(episode.cams, null);
    ui.hud(true);
    playing = true;
    watched = null;
    rest = 0;
    lies = light = null;
    outside(0);
    controls.release();
    const s = game.state;
    stage.show(s, holds, { at: s.at, yaw: s.yaw });
    tags();
    events();
  }
  /** How much of its way the boat has behind it. episode.berth: the event that says it is there, and the seconds until then. */
  function onItsWay() { const { event, after } = episode.berth, due = game.state.waiting[event]; return due === undefined ? 0 : 1 - (due - game.state.t) / after; }
  /** What the state changes far outside: where the boat is (episode.boat: true or a list for pick) and the morning (episode.dawn). */
  function outside(seconds = 300) {
    const dawn = Boolean(episode.dawn) && holds(episode.dawn, game.state), boat = Array.isArray(episode.boat) ? pick(episode.boat, game.state) : episode.boat ? 'waits' : false;
    if (boat !== lies || boat === 'comes') { lies = boat; stage.boat(boat, boat === 'comes' ? onItsWay() : 0); }
    if (dawn !== light) { light = dawn; host.scene.setTime(dawn ? 'sunset' : 'night', seconds); } // a low sun: the simulator has no morning of its own
  }
  /** The board on the wall of the control room shows the marks of the player. */
  const tags = () => stage.board(game.state.marks, game.state.items.includes('tag23'));
  /** A moment of darkness, then `then`, then light again. */
  function dark(then, stay = false) {
    busy = true;
    controls.release();
    ui.dark(true);
    blackUntil = clock + (reduced ? 0.05 : 0.3);
    afterDark = () => { then(); if (!stay) lift(); };
  }
  function lift() { ui.dark(false); busy = false; }
  const put = (e) => { stage.show(game.state, holds, { at: e.at, yaw: e.yaw }); view = null; };
  const arrow = (e) => { const a = e.side; return Math.abs(a) < 0.7 ? '↑' : Math.abs(a) > 2.4 ? '↓' : a > 0 ? '←' : '→'; }; // the captions point where the sound comes from
  /** A sound at [x, y, z]: what of it reaches the player. Without a height: that of the player. */
  const hear = (x, z, reach, y = game.state.at[1] + 1) => air.ear(game.state, { at: [x, y, z] }, reach);
  const here = (v = 1) => ({ v, pan: 0, side: 0, cut: 16000 });
  /** Somebody speaks: with a voice, or only the click of the radio. */
  function say(who, text) { const v = game && air.voice(who, game.state); if (!v) return; if (sound.voices) sound.speak(text, v.who, v.by, v.ear); else if (v.by === 'radio') sound.play('click'); }

  /** The hand goes to a door, a switch or something on a table. */
  function touch(id, seconds) {
    const d = episode.doors.find((x) => x.id === id), p = episode.spots.find((x) => x.id === id && !x.person && !x.hide), at = d ? [d.at[0], (d.y === undefined ? 7 : d.y) + 1.05, d.at[1]] : p && p.at, s = game.state;
    if (at && Math.hypot(at[0] - s.at[0], at[2] - s.at[2]) < 2.4) stage.touch(at, seconds);
  }

  function events() {
    const T = words();
    for (const e of game.drain()) {
      const s = game.state;
      if (e.type === 'say') ui.say(e);
      else if (e.type === 'note') { controls.release(); sound.play('paper'); ui.note(e.id); } else if (e.type === 'panel') { controls.release(); if (e.id === 'board') ui.board(game, (p, m) => { game.mark(p, m); tags(); }); else if (e.id === 'cams') game.watch(episode.cams[0].id); else ui.power(game); } else if (e.type === 'item') { if (target) touch(target.id, 0.7); ui.toast(T.ep.item[e.id].got); sound.play('take'); if (e.id === 'tag23') tags(); } else if (e.type === 'talk') { if (e.id) { controls.release(); ui.talk(e); say(e.by, T.ep.talk[e.id][e.node]); } else { ui.close(); sound.hush(); } } else if (e.type === 'goal') sound.play('take', here(0.6));
      else if (e.type === 'watch') { ui.cams(episode.cams, e.id, Boolean(s.fan)); if (e.id) sound.play('switch', here(0.4)); }
      else if (e.type === 'wedge') { const d = episode.doors.find((x) => x.id === e.id), at = hear(d.at[0], d.at[1], 24); if (!e.broken) touch(e.id, 0.8); sound.play(e.broken ? 'slip' : 'wedge', at); if (e.broken) ui.caption('slip', arrow(at)); }
      else if (e.type === 'trust') ui.toast(T.ui.trust[e.more ? 'more' : 'less'].replace('{name}', T.ep.crew[e.id].name));
      else if (e.type === 'tip') ui.say({ by: e.by, text: T.ep.tip.replace('{place}', T.ep.place[e.room]) });
      else if (e.type === 'zone') dark(() => put(e));
      else if (e.type === 'climb') { stage.climb(e.id, e.end); rungs = 0; sound.play('rung', here(0.8)); if (!taught) { taught = true; ui.toast(T.ui.keys.climb, 5); } }
      else if (e.type === 'doors') { const d = episode.doors.find((x) => x.id === e.id), at = hear(d.at[0], d.at[1], 22, (d.y === undefined ? 7 : d.y) + 1); if (target && target.id === e.id) touch(e.id, 0.55); if (d.zone === s.zone) sound.play('door', at, e.open); } else if (e.type === 'refused') { if (target) touch(target.id, 0.5); ui.toast(T.ep.refuse[e.why]); sound.play('handle', here(0.4)); } else if (e.type === 'saved') ui.toast(T.ui.saved);
      else if (e.type === 'checkpoint') keep({ save: e.save });
      else if (e.type === 'scene' && e.id === 'boat') stage.boat(true);
      else if (e.type === 'sound') { const p = s.watch && e.at ? here(0.14) : e.at ? hear(e.at[0], e.at[1], 40) : here(); sound.play(e.id, p); if (e.id === 'ring' && s.watch) ui.cams(episode.cams, s.watch, true); if (T.ep.caption[e.id]) ui.caption(e.id, e.at ? arrow(p) : ''); } else if (e.type === 'threat' && s.watch) { if (e.id === 'push' && s.threat.door) stage.push(s.threat.door); } else if (e.type === 'threat') { // a camera has no ear
        const t = s.threat, p = hear(t.x, t.z, 26);
        if (e.id === 'push' && t.door) stage.push(t.door);
        sound.play(e.id, e.id === 'chase' || e.id === 'lost' ? here() : p, true);
        ui.caption(e.id, arrow(p));
      } else if (e.type === 'hide') {
        const spot = e.id && episode.spots.find((p) => p.id === e.id);
        if (spot) { const room = episode.spaces.find((p) => p.id === s.place); stage.peek(spot.at, Math.atan2(-((room.x[0] + room.x[1]) / 2 - spot.at[0]), -((room.z[0] + room.z[1]) / 2 - spot.at[2]))); } else stage.stand(s.at, s.yaw);
        sound.play('cloth', here(0.8));
      } else if (e.type === 'hurt') { sound.play('hurt'); ui.hurt(); ui.toast(T.ep.hurt[e.health > 1 ? 'again' : 'text']); } else if (e.type === 'heal') { sound.play('cloth', here(0.8)); ui.toast(T.ep.hurt.heal); } else if (e.type === 'winded') { sound.play('pant', here(0.8)); ui.caption('winded', ''); } else if (e.type === 'spray') { sound.play('spray', here()); ui.caption('spray', ''); stage.cloud(e.from, e.to); } else if (e.type === 'broken') {
        const d = episode.doors.find((x) => x.id === e.id), at = hear(d.at[0], d.at[1], 34);
        sound.play('broken', at);
        ui.caption('broken', arrow(at));
      } else if (e.type === 'caught') { sound.play('caught'); ui.hush(); dark(() => { put(e); ui.caught(e.lost ? T.ep.caught : null, e.contacts === episode.caught.limit - 1); }, true); } else if (e.type === 'rewind') { sound.play('caught'); ui.hush(); dark(() => { put(e); ui.rewind(); }, true); } else if (e.type === 'end') {
        playing = false;
        const last = part().best, r = e.result;
        keep({ save: null, best: r.mode === 'survival' && last && (last.saved.length - r.saved.length || last.late - r.late) > 0 ? last : r });
        if (r.how === 'boat') { stage.boat(true); sound.play('horn'); }
        ui.close();
        ui.hush();
        const next = WAYS.find((w) => w.after === mode);
        if (next) fetchPack(next.pack).catch(() => {}); // the next chapter is open now
        dark(() => { ui.hud(false); ui.end(e.result, mode, next && next.id); }, true);
        busy = false;
      }
    }
    if (game && playing) outside();
    if (game && playing && !busy) stage.show(game.state, holds);
  }

  function step(dt) {
    if (paused()) return;
    rest += dt;
    if (rest < STEP - 1e-9) return;
    rest -= STEP;
    const p = stage.player(), i = view || {}, w = director.walker;
    game.step(STEP, { ...p, moving: game.state.hidden || !w || !w.moving ? '' : i.run && !game.state.winded ? 'run' : 'walk', quiet: i.quiet, hold: i.hold, climb: stage.climbing });
    events();
  }

  /** What stands in front of the player, with the words for the button. */
  function look() {
    const t = game.target();
    if (!t) return null;
    const D = words().ep.do;
    const label = t.kind === 'leave' ? D.leave : t.kind === 'door' ? (t.open ? D.close : t.locked ? D.locked : D.open) : t.kind === 'ladder' ? (t.locked ? D.climbShut : t.end === 'top' ? D.climbDown : D.climbUp) : D[(episode.spots.find((p) => p.id === t.id) || t).label || t.id];
    return { ...t, label: t.wedged ? D.unwedge : label };
  }
  let marked = '';
  function mark(t) {
    const key = t && t.kind !== 'leave' ? t.id + (t.open ? 'o' : '') + (t.end || '') : '';
    if (key === marked) return;
    marked = key;
    if (!key) { host.scene.highlight(null); return; }
    const d = episode.doors.find((x) => x.id === ((episode.spots.find((q) => q.id === t.id) || {}).door || t.id)), w = episode.ways.find((x) => x.id === t.id), p = episode.spots.find((x) => x.id === t.id), l = episode.ladders.find((x) => x.id === t.id);
    let at, half;
    if (l) { at = [l.foot[0], (t.end === 'top' ? l.top + (t.locked ? 0 : 0.5) : l.foot[1] + 1), l.foot[2]]; if (t.locked) { at[0] += (l.out[0] * l.hatch.deep) / 2; at[2] += (l.out[1] * l.hatch.deep) / 2; half = [0.5, 0.08, 0.5]; } else half = Math.abs(l.out[0]) > 0.5 ? [0.06, t.end === 'top' ? 0.5 : 1, 0.25] : [0.25, t.end === 'top' ? 0.5 : 1, 0.06]; } else if (d) { at = [d.at[0], (d.y === undefined ? 7 : d.y) + 1.03, d.at[1]]; half = t.open ? [0, 0, 0] : d.side === 'x' ? [0.55, 1.02, 0.05] : [0.05, 1.02, 0.55]; } else if (w) { at = [w.at[0], w.at[1] + 1.05, w.at[2]]; half = w.side === 'z' ? [0.2, 1.05, 0.6] : [0.6, 1.05, 0.2]; } else if (p) { at = p.at; half = p.person ? [0, 0, 0] : p.hide ? [0.45, 0.8, 0.45] : [0.3, 0.3, 0.3]; } else { at = (game.state.dropped[t.id.slice(5)] || game.state).at; half = [0.3, 0.35, 0.3]; }
    host.scene.highlight(half[0] || half[1] ? { bounds: stage.bounds(at, half) } : null);
  }

  let free = '';
  function frame(dt) {
    clock += dt;
    const size = host.scene.viewport.width + 'x' + host.scene.viewport.height;
    if (size !== free) { free = size; director.setFreeArea({ left: 0, top: 0, right: host.scene.viewport.width, bottom: host.scene.viewport.height }, true); }
    if (afterDark && clock >= blackUntil) { const f = afterDark; afterDark = null; f(); }
    const want = controls.read(dt);
    if (!game || !stage) { ui.update({ goal: null, progress: 0, charge: 1, danger: 0 }, dt); return; }
    const s = game.state, w = director.walker, still = paused();
    if (s.winded) want.run = false; // out of breath
    view = want;
    stage.moves({ run: want.run, quiet: want.quiet && !want.run });
    if (director.third !== (behind && playing && !s.hidden)) director.setThird(!director.third);
    if (game.progress > 0 && target) touch(target.id, 0.25);
    if (director.mode === 'walk') {
      const go = !still && !s.hidden && !s.watch, k = want.quiet ? 0.46 : 1, m = Math.max(1, Math.hypot(want.forward, want.right));
      Object.assign(director.input, { forward: go ? (want.forward / m) * k : 0, right: go ? (want.right / m) * k : 0, run: go && want.run });
      if (!still && !s.watch && (want.dx || want.dy)) director.look(want.dx, want.dy);
    }
    // own steps
    if (w && Math.abs(w.stride - stride) > (want.run ? 1.05 : 0.78)) { if (!still && Math.abs(w.stride - stride) < 3) { foot = -foot; sound.play('step', here(want.quiet ? 0.2 : want.run ? 1 : 0.55), { floor: air.floor(s), foot }); } stride = w.stride; }
    if (w && w.ride) { if (w.ride.rungs !== rungs) { rungs = w.ride.rungs; sound.play('rung', { ...here(want.quiet ? 0.3 : 0.7), pan: rungs % 2 ? 0.2 : -0.2 }); } }
    // the one in the corridor
    const t = s.threat, inside = s.zone === episode.threat.zone && t.mode !== 'away', far = inside ? Math.hypot(t.x - s.at[0], t.z - s.at[2]) : 99;
    if (inside && !still && Math.abs(t.moved - shadeSteps) > 0.82) {
      if (Math.abs(t.moved - shadeSteps) < 2) { const p = hear(t.x, t.z, 24); sound.play('heavy', { ...p, v: p.v * (s.power.vent ? 0.7 : 1) }, { drag: Math.floor(t.moved / 0.82) % 2 === 0, floor: pack.SOUND.FLOORS.places[t.room] }); if (far < 13) ui.caption(far < 4 ? 'near' : 'steps', arrow(p)); }
      shadeSteps = t.moved;
    }
    const close = inside ? Math.max(t.mode === 'chase' ? 1 : 0, t.alert, far < 6 ? (6 - far) / 8 : 0) : 0;
    danger += (close - danger) * Math.min(1, dt * 3);
    watchLeft -= dt;
    if (watchLeft <= 0) { watchLeft = 2; watched = inside && s.power.cams && s.flags.power ? t.room : null; }
    if (s.watch && !s.fan && bell) ui.cams(episode.cams, s.watch); // the telephone is free again
    bell = Boolean(s.fan);
    const fan = s.fan && episode.spots.find((p) => p.id === s.fan.id), all = air.now(s, clock, still ? 0 : dt, fan && fan.at);
    for (const [id, e, first] of all.play) { sound.play(id, e); if (first && words().ep.caption[id]) ui.caption(id, arrow(e)); }
    sound.update({ levels: all.levels, room: all.room, danger: still ? 0 : danger }, dt);
    target = still ? null : look();
    mark(target);
    const g = playing && !still ? game.guide() : null, other = still ? null : game.second(), rules = episode.rules || {}, safe = (rules.rescue || []).filter((id) => s.flags['safe:' + id]).length;
    ui.update({
      goal: s.goal, place: s.place, target, alt: other && { kind: other.alt, label: words().ep.do[other.alt === 'spray' ? 'cloud' : 'wedge'] },
      rescue: rules.rescue ? { left: s.left, health: s.health, most: rules.health, breath: s.breath, winded: s.winded, kit: s.kit, safe, all: rules.rescue.length } : null, progress: game.progress, torch: s.torch.on, charge: s.torch.charge, clock: s.watch ? story(s) : '', hidden: Boolean(s.hidden) && !still, danger, watch: watched,
      guide: g && { angle: turned(Math.atan2(-(g.at[0] - s.at[0]), -(g.at[2] - s.at[2])) - (w ? w.yaw : s.yaw)), far: Math.round(Math.hypot(g.at[0] - s.at[0], g.at[2] - s.at[2])) + (host.lang() === 'ru' ? ' м' : ' m'), up: Math.abs(g.at[1] - 1.1 - s.at[1]) > 2.4 ? Math.sign(g.at[1] - s.at[1]) : 0 },
    }, dt);
  }

  function close() {
    if (closed) return;
    closed = true;
    stopLang();
    if (window.__USE_APP) delete window.__USE_APP.outbreak;
    document.removeEventListener('visibilitychange', awake);
    controls.close();
    sound.close();
    host.scene.highlight(null);
    director.setThird(thirdBefore);
    Object.assign(director.input, { forward: 0, right: 0, run: false });
  }

  // ------------------------------------------------------------------ loading
  /** Puts the place of a way to play on the stage; what stood there before goes, with its memory. False: left meanwhile. */
  async function build(way) {
    const id = wayOf(way).pack, before = standing;
    playing = false;
    ui.close();
    ui.start({ ready: false, share: 0, missing: false });
    let next = null;
    try { next = await fetchPack(id); } catch (e) {
      if (!before) throw e;
      console.error('chapter ' + way, e); // the others can still be played
      if (!closed) ui.start({ ready: true, share: 1, missing: true });
      return false;
    }
    if (closed) return false;
    game = stage = standing = null;
    host.scene.highlight(null);
    mode = way;
    pack = next;
    episode = pack.EPISODES[way];
    air = createScene(episode, pack.SOUND);
    const tracker = createLoadTracker(
      [{ id: 'world', required: true }, { id: 'later', required: false }],
      [{ id: 'world', stage: 'world' }, ...tasksOf('world', [...FILES.kits, ...FILES.platform]), ...ownTasks('world', id), { id: 'build', stage: 'world' }, ...tasksOf('later', FILES.later)],
    );
    let share = -1;
    const stopTracker = tracker.on((t) => { const n = Math.floor(t.requiredShare * 50) / 50; if (n !== share && !closed) { share = n; ui.start({ share: n }); } });
    try {
      host.scene.setTime('night', 0);
      director.setThird(false);
      // the graphics of the opt-in realism edition: its code and its files are in that build only
      const realism = import.meta.env.VITE_OUTBREAK_REALISM === '1' ? (await import('./realism/index.js')).createRealism : null;
      const done = await host.scene.load({ environment: 'outbreak' + (id === 'incident' ? '' : '-' + id), guest: (shell, given) => createWorld(shell, { ...given, realism: realism && realism({ tierName: shell.tierName }), pack, episode, stories: Object.values(pack.EPISODES), words: signs(), reduced, onStage: (x) => { stage = x; } }), tracker });
      if (done === false) throw new Error('the platform could not be loaded: ' + ((window.__USE_DIAG || {}).loadError || ''));
      if (!done || closed) return false;
      standing = id;
      stage.words(signs());
      ui.start({ ready: true, share: 1 });
      return true;
    } finally { stopTracker(); }
  }
  try {
    // the place of the chapter that is played now stands ready; a chapter that cannot be fetched leaves the others as they are
    await Promise.all(WAYS.filter(isOpen).map((w) => fetchPack(w.pack).catch((e) => console.error('chapter ' + w.id, e))));
    const at = nextUp(WAYS, { open: (w) => isOpen(w) && packs[w.pack], saved: (w) => readStore(w.id) });
    if (closed) return {};
    ui.words();
    ui.start();
    await build(at.id);
  } catch (e) { close(); throw e; }
  return { step, frame, close, get game() { return game; } };
}
