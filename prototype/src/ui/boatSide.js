// Muster area and lifeboat in one drawing (ROADMAP 1h.7f2): the tags on the board, who stands on the deck, and the boat with
// its straps, ropes, door and hooks between the deck and the water. In the 3D picture the board and the boat are never seen
// together. It only shows the state of the exercise. ILLUSTRATIVE (Class C), not to scale.
import { createSide } from './side.js';

export const VIEW = { x: 0, top: 0, w: 172, h: 104 };
const DECK = 66, SEA = 91, HOME = 47, SPOT = (i) => 11 + i * 8.6, FROM = -8, STAIR = 96, ARM = 21, FALLS = [114, 142], MIDDLE = 128;
const clamp01 = (x) => Math.max(0, Math.min(1, x || 0));

/** What the drawing shows (pure; exported for tests). */
export function boatOf({ moves: m, effects: e }) {
  const who = Array.from({ length: 10 }, (_, i) => clamp01(e['person' + i])), gone = clamp01(e.inside) * 9; // the first on the list go first
  return {
    tags: Array.from({ length: 9 }, (_, i) => m['tag' + i] > 0), siren: e.siren > 0, report: m.report,
    people: who.map((u, i) => ({ u, in: i < 9 ? clamp01(gone - i) : 0 })), seats: Math.floor(gone + 1e-6),
    straps: [m.gripe1 < 0.5, m.gripe2 < 0.5], brake: m.brake > 0.5, lifts: e.lifts > 0, shut: m.hatch > 0.95, down: clamp01(e.drop), hooks: e.hooks > 0.5, speed: clamp01(e.speed), away: clamp01(e.away),
  };
}

export function createBoatSide({ label }) {
  const { el, svg, make, place } = createSide(VIEW, label), set = (e, name, on) => e.setAttribute('class', name + (on ? ' on' : ''));
  el.classList.add('muster');
  // the board
  make('rect', { class: 'choke', x: 5, y: 4, width: 52, height: 38, rx: 2 }, svg);
  const tags = Array.from({ length: 9 }, (_, i) => make('rect', { class: 'tagcard', x: 9 + 15.4 * (i % 3), y: 8 + 11 * Math.floor(i / 3), width: 13.2, height: 8, rx: 1 }, svg));
  const horn = make('g', { class: 'horn', transform: 'translate(71,12) scale(.9)' }, svg);
  make('path', { class: 'body', d: 'M-5,-2.4 H-1 L5,-7 V7 L-1,2.4 H-5 Z' }, horn);
  make('path', { class: 'wave', d: 'M8,-3.6 A5,5 0 0 1 8,3.6 M10.8,-6.4 A9,9 0 0 1 10.8,6.4' }, horn);
  // sea, legs, deck, arm
  make('rect', { class: 'sea', x: 0, y: SEA, width: VIEW.w, height: VIEW.h - SEA }, svg);
  for (const x of [16, 84]) make('path', { class: 'leg', d: `M${x},${DECK} V${VIEW.h}` }, svg);
  make('path', { class: 'lace', d: `M16,${DECK + 4} L84,${VIEW.h} M84,${DECK + 4} L16,${VIEW.h}` }, svg);
  make('path', { class: 'deck', d: `M0,${DECK} H102` }, svg);
  make('path', { class: 'arm', d: `M99,${DECK} V${ARM} H150` }, svg);
  const people = Array.from({ length: 10 }, () => { const g = make('g', { class: 'crewman' }, svg); make('circle', { cx: 0, cy: -11.4, r: 2.3 }, g); make('path', { d: 'M-2.6,0 V-5.4 A2.6,2.6 0 0 1 2.6,-5.4 V0 Z' }, g); return g; });
  const winch = make('circle', { class: 'shell rest', cx: 90, cy: DECK - 5.5, r: 4 }, svg);
  // the boat with everything that goes along
  const ropes = FALLS.map(() => make('path', { class: 'rope' }, svg)), boat = make('g', {}, svg);
  make('path', { class: 'lifeboat', d: 'M-23,0 C-22,-7 -14,-11.5 0,-11.5 C14,-11.5 22,-7 24,0 C20,7.5 12,9 0,9 C-12,9 -20,7 -23,0 Z' }, boat);
  make('path', { class: 'fender', d: 'M-23,0 H24' }, boat);
  make('rect', { class: 'inside', x: 9, y: -6.6, width: 5, height: 3.6 }, boat); make('rect', { class: 'inside', x: -15, y: -6.6, width: 5, height: 3.6 }, boat);
  const door = make('rect', { class: 'hatchway', x: -4, y: -9, width: 8, height: 9 }, boat), blade = make('g', {}, boat);
  for (let k = 0; k < 2; k++) make('path', { class: 'spoke', d: 'M0,-3.6 V3.6', transform: `rotate(${90 * k})` }, blade);
  const straps = FALLS.map((x) => make('path', { class: 'gripe', d: `M${MIDDLE - x},-12 V10` }, boat)).reverse(); // the bow is on the right
  const hooks = FALLS.map(() => make('circle', { class: 'part', r: 2.4 }, svg)), waves = make('path', { class: 'surface' }, svg);
  let last = null, a = 0;
  return {
    el, place,
    /** now: ms */
    update(scene, now = performance.now()) {
      const s = boatOf(scene), dt = last === null ? 0 : Math.min(0.2, (now - last) / 1000), y = HOME + (SEA - 3 - HOME) * s.down, swell = s.down >= 1 ? 1 : 0, bob = swell * 1.1 * Math.sin(now / 900), x = MIDDLE + 70 * s.away;
      last = now;
      tags.forEach((e, i) => set(e, 'tagcard', s.tags[i]));
      set(horn, 'horn', s.siren);
      people.forEach((g, i) => {
        const p = s.people[i], u = p.u * p.u * (3 - 2 * p.u), at = FROM + (SPOT(i) - FROM) * u, to = at + (STAIR - at) * p.in;
        g.setAttribute('transform', `translate(${to.toFixed(1)},${(DECK - (p.u > 0 && p.u < 1 ? Math.abs(Math.sin(now / 130 + i)) * 0.8 : 0)).toFixed(1)}) scale(.92)`);
        g.style.display = p.u > 0.02 && p.in < 1 ? '' : 'none';
        g.setAttribute('class', 'crewman' + (i === 9 ? ' guest' : ''));
      });
      boat.setAttribute('transform', `translate(${x.toFixed(1)},${(y + bob).toFixed(1)}) rotate(${(swell * 1.6 * Math.sin(now / 1100 + 1)).toFixed(2)})`);
      FALLS.forEach((f, i) => { const end = s.hooks ? SEA - 20 : y + bob - 13; ropes[i].setAttribute('d', `M${f},${ARM} V${end.toFixed(1)}`); hooks[i].setAttribute('cx', f); hooks[i].setAttribute('cy', end.toFixed(1)); hooks[i].setAttribute('class', 'part ' + (s.hooks ? 'open' : 'shut')); });
      straps.forEach((e, i) => { e.style.display = s.straps[i] ? '' : 'none'; });
      set(door, 'hatchway', s.shut);
      winch.setAttribute('class', 'shell ' + (s.lifts ? 'warn' : s.brake ? 'good' : 'rest'));
      a = (a + 700 * dt * s.speed) % 360;
      blade.setAttribute('transform', `translate(-25.5,4) scale(${Math.max(0.25, Math.abs(Math.cos((a * Math.PI) / 180))).toFixed(2)},1)`);
      const k = now / 700;
      waves.setAttribute('d', 'M' + Array.from({ length: 24 }, (_, i) => `${(i * 7.5).toFixed(1)},${(SEA + 1.1 * Math.sin(k + i * 0.9)).toFixed(1)}`).join(' L'));
    },
  };
}
