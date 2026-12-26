// The ground below the rig (ROADMAP 1f): the block of rocks, the bit at the bottom of the hole, core
// and cuttings. Everything shown comes from src/geo (rocks, structures, well, bit); this module draws
// the panel, sends the choices to the scene and moves the camera. ILLUSTRATIVE (Class C).
// At sea (1g.7) it is the same block with water on top; texts under `geology.sea` take the place of those they replace.
import { drawBrand } from '../ui/brand.js';
import { h, icon } from '../ui/dom.js';
import { t, has, getLang } from '../i18n/i18n.js';
import { BLOCK, INTERVALS, TRACKS, UNITS, WELL_LENGTH, intervalAt, logAt, wellAt } from '../geo/model.js';
import { DRILL, advanceDrill, beforeNext, createDrill, drillView, jumpTo, paceAt, setBit, setLifted, setRunning, windowAt } from '../geo/drill.js';
import { shuffle } from '../learn/rng.js';
import { WATER_DEPTH } from '../scene/offshore/layout.js';
import { PARTS, SHOE, WELL as TUBE, WELL_VIEW, mdAt, yAt } from '../scene/subsurface.js';

export const SHAPES = ['anticline', 'syncline', 'fault', 'unconformity', 'trap'];
const TABS = ['rocks', 'shapes', 'well'];
const DRAW_EVERY = 0.15; // s between two updates of the numbers
const CUT_STEP = 20;
// the four views below the ground, from the widest to the closest: name of the text and stage of the scene
export const LEVELS = [['block', 'geo'], ['hole', 'well'], ['bit', 'bit'], ['core', 'core']];
const DIVE = 95, DIG = 26; // metres along the hole per second: the ride down the well, drilling in the view from inside
/** Word for a relative value 0 .. 1. */
export const levelOf = (v) => (v < 0.06 ? 'none' : v < 0.35 ? 'low' : v < 0.65 ? 'medium' : 'high');
/** Shows as many labels as fit without covering each other; the first ones in the list win. */
export function keepApart(items, gapY = 20) {
  const kept = [];
  return items.map((q) => {
    const free = q.ok && !kept.some((k) => Math.abs(k.y - q.y) < gapY && q.x < k.x + k.w + 6 && k.x < q.x + q.w + 6);
    if (free) kept.push(q);
    return free;
  });
}
/** Four names to choose from, one of them right. */
export function quizOptions(k, rng = Math.random) {
  const others = shuffle(INTERVALS.map((_, i) => i).filter((i) => i !== k), rng).slice(0, 3);
  return shuffle([k, ...others], rng);
}

export function createGeologyUi({ scene, show, btn, voice, fade, enter, prepare, syncButtons, layout, onLeave, reducedMotion, atSea = () => false, rng = Math.random }) {
  const tr = (key, p) => t('geology.' + (atSea() && has('geology.sea.' + key) ? 'sea.' : '') + key, p);
  const unitText = (i, field) => tr(`units.${UNITS[i].id}.${field}`);
  const lower = (i) => unitText(i, 'short').toLowerCase();
  const metres = (n, digits = 0) => tr('metres', { n: n.toFixed(digits) });
  const $ = (id) => document.getElementById(id);
  const director = scene.director;
  const R = { on: false, token: 0, tab: 'rocks', unit: -1, tapped: null, shape: null, md: INTERVALS[3].to - DRILL.before, view: 'whole', level: 0, cut: 0, k: 0, quiz: null, since: 0, waiting: null, els: null, spin: 0, dive: false, dig: false, near: false, part: null, zoom: 'whole' };
  const drill = createDrill();
  const box = $('geoLabels');
  const fly = (s) => (reducedMotion ? 0 : s);
  const geo = () => scene.geo.now;
  const tall = () => innerWidth < innerHeight;
  // a square of the picture of rock i, or (wide, 16 : 5) a band out of its middle
  const pic = (i, wide = false) => { const row = Math.floor(i / 4); return h('i', { class: 'rock-pic' + (wide ? ' wide' : ''), style: `background-position:${(((i % 4) / 3) * 100).toFixed(2)}% ${((wide ? (row + 0.34375) / 2.6875 : row / 2) * 100).toFixed(2)}%`, 'aria-hidden': 'true' }); };

  // ------------------------------------------------------------ coming and going
  /** Loads the geological stages when needed, then draws `first` on `stage`. */
  async function open(stage, first) {
    prepare();
    enter();
    const mine = ++R.token;
    if (!geo()) {
      show('geo', tr('kicker'), [h('p', { class: 'reply', role: 'status' }, tr('loading'))], [btn(tr('surface'), leave, '', 'prev')], () => {});
      syncButtons();
      try {
        const g = await scene.geo.load();
        document.documentElement.style.setProperty('--rocks', `url(${g.atlas.toDataURL('image/jpeg', 0.85)})`);
        g.setDrill(drill);
        Object.assign(R, { level: 0, cut: 0, unit: -1, shape: null }); // a new block, also after a change of the environment
        drill.water = atSea() ? WATER_DEPTH : 0;
      } catch (e) {
        if (mine === R.token) show('geo', tr('kicker'), [h('p', { class: 'feedback bad', role: 'alert' }, tr('failed'))], [btn(tr('surface'), leave, '', 'prev'), btn(tr('retry'), () => open(stage, first), 'main')], () => {});
        return;
      }
      if (mine !== R.token) return; // left meanwhile
    }
    go(stage, first);
  }
  function go(stage, draw) {
    setRunning(drill, false);
    const mine = ++R.token;
    R.on = true;
    fade(() => {
      if (mine !== R.token) return;
      R.dive = R.dig = false;
      if (scene.well) scene.well.run = null;
      scene.setStage(stage);
      labels([]);
      drawBar(); // first: it takes a part of the screen
      draw();
      syncButtons();
    });
  }
  function halt() {
    R.token += 1;
    if (!R.on) return;
    R.on = false;
    R.els = null;
    R.quiz = null;
    R.dive = R.dig = false;
    if (scene.well) { scene.well.run = null; scene.well.setDepth(); } // as the tour of the mud shows it
    setRunning(drill, false);
    labels([]);
    voice.stop();
    drawBar();
  }
  /** Which of the four views is open, always in sight. */
  function drawBar() {
    const bar = $('underBar');
    bar.hidden = !R.on;
    if (!R.on) return;
    bar.setAttribute('aria-label', tr('levels.label'));
    bar.replaceChildren(...LEVELS.map(([id, stage]) => h('button', { type: 'button', data: { level: id }, 'aria-pressed': String(scene.stage === stage), onclick: () => { if (scene.stage !== stage) toLevel(id); } }, tr('levels.' + id))),
      h('p', {}, tr('levels.about.' + LEVELS.find(([, stage]) => stage === scene.stage)[0], { w: ((BLOCK.x1 - BLOCK.x0) / 1000).toFixed(1), d: (BLOCK.depth / 1000).toFixed(1) })));
  }
  /** The same place of the well in another view. */
  function toLevel(id) {
    if (id === 'hole') openHole(R.md);
    else if (id === 'bit') openDrill(R.md);
    else if (id === 'core') openCore(INTERVALS.indexOf(intervalAt(R.md)));
    else openBlock('well');
  }
  function leave() { halt(); onLeave(); }
  const raised = ([x, y, z], by) => [x, y + by, z];
  const look = (v, s = 1.4) => { layout(); director.flyFit(v.tall && tall() ? { ...v, pos: raised(v.pos, v.tall), target: raised(v.target, v.tall) } : v, fly(s)); };

  const seg = (label, options, value, pick) => h('div', { class: 'seg tight', role: 'group', 'aria-label': label }, options.map(([id, text]) => h('button', { type: 'button', 'aria-pressed': String(id === value), data: { value: id }, onclick: () => pick(id) }, text)));
  function slider(label, { min, max, step, value, text }, input) {
    const out = h('b', {}, text(value));
    const el = h('input', { type: 'range', min, max, step, 'aria-label': label });
    el.value = value;
    el.addEventListener('input', () => { const v = Number(el.value); input(v); out.textContent = text(v); el.setAttribute('aria-valuetext', out.textContent); });
    return { el, out, box: h('label', { class: 'slide' }, h('span', {}, h('span', {}, label), out), el) };
  }
  const meter = (name, v, text = tr('level.' + levelOf(v))) => h('div', { class: 'meter' }, h('span', {}, name), h('b', {}, text), h('i', { class: 'share' }, h('i', { style: `width:${Math.round(v * 100)}%` })));

  // ------------------------------------------------------------ the block
  const openBlock = (tab = 'rocks', { unit = -1, shape = null } = {}) => {
    const first = () => { R.view = 'whole'; setTab(tab, unit, shape, 0); voice.narrate(unit < 0 && !shape ? tr('title') + '. ' + tr('lead') : ''); };
    if (geo() && scene.stage !== 'surface' && R.on) go('geo', first); else open('geo', first);
  };
  function setTab(tab, unit = -1, shape = null, seconds = 1.4) {
    R.tab = tab;
    R.unit = unit;
    R.shape = shape;
    R.tapped = null;
    const b = geo().block;
    R.dive = false;
    if (tab !== 'rocks' || unit >= 0) { R.level = Math.min(R.level, unit < 0 ? 0 : unit); if (tab !== 'rocks') R.cut = 0; b.setCut(R.cut); b.setLevel(R.level); }
    b.setUnit(unit);
    b.setStructure(shape);
    b.showWell(tab !== 'shapes' || shape === 'trap');
    b.setMd(tab === 'well' ? R.md : WELL_LENGTH);
    drawBlock();
    aim(seconds);
  }
  function aim(seconds = 1.4) {
    if (scene.stage === 'well') { holeView(seconds); return; }
    const v = geo().views[scene.stage];
    if (scene.stage === 'core') { geo().core.setTall(tall()); look(tall() ? v.tall : v.wide, seconds); return; }
    if (scene.stage === 'bit') { look(v[drill.lifted ? 'bottom' : R.near ? 'close' : 'front'], seconds); return; }
    look(R.shape ? v[R.shape] : R.tab === 'well' ? v.section : R.level > 0 && R.view === 'whole' ? v.dome : v[R.view], seconds);
  }
  const where = (k) => { const v = INTERVALS[k]; return k === INTERVALS.length - 1 ? tr('rangeOpen', { from: Math.round(v.from) }) : tr('range', { from: Math.round(v.from), to: Math.round(v.to), t: Math.round(v.to - v.from) }); };
  const kOf = (i) => INTERVALS.findIndex((v) => v.i === i);

  function drawBlock() {
    const tabs = seg(tr('tabs.label'), TABS.map((id) => [id, tr('tabs.' + id)]), R.tab, (id) => setTab(id));
    const [parts, buttons] = R.tab === 'rocks' ? (R.unit < 0 ? rockList() : rockCard(R.unit)) : R.tab === 'shapes' ? (R.shape ? shapeCard(R.shape) : shapeList()) : wellPanel();
    show('geo', tr('kicker'), [tabs, ...parts, h('p', { class: 'note' }, tr('note'))], buttons, drawBlock);
    blockLabels();
    syncButtons();
  }
  function rockList() {
    const off = slider(tr('takeOff'), { min: 0, max: UNITS.length - 1, step: 1, value: R.level, text: (v) => (v ? tr('offUntil', { name: unitText(v, 'short') }) : tr('whole')) }, (v) => { const first = (R.level === 0) !== (v === 0); R.level = v; geo().block.setLevel(v, reducedMotion); blockLabels(); if (first) aim(1.1); });
    const cut = slider(tr('cut'), { min: 0, max: 640, step: CUT_STEP, value: R.cut, text: (v) => (v ? tr('cutAt', { n: v }) : tr('cutZero')) }, (v) => { R.cut = v; geo().block.setCut(v); blockLabels(); });
    return [[
      h('h2', {}, tr('title')), h('p', { class: 'lead' }, tr('lead')),
      seg(tr('views.label'), [['whole', tr('views.whole')], ['section', tr('views.section')]], R.view, (id) => { R.view = id; drawBlock(); aim(); }), off.box, cut.box,
      h('h3', {}, tr('tops')),
      h('div', { class: 'links' }, UNITS.map((u, i) => h('button', { type: 'button', class: 'link', data: { rock: u.id }, onclick: () => setTab('rocks', i) }, pic(i), h('span', {}, h('b', {}, unitText(i, 'name')), where(kOf(i)))))),
    ], [btn(tr('surface'), leave, '', 'prev'), btn(tr('drill.run'), () => openDrill(R.md), 'main', 'next')]];
  }
  function rockCard(i) {
    const k = kOf(i), u = UNITS[i];
    const sec = (key, field) => [h('h3', {}, tr('card.' + key)), h('p', {}, unitText(i, field))];
    return [[
      pic(i, true), h('h2', {}, unitText(i, 'name')), h('p', { class: 'lead' }, where(k)), R.tapped ? h('p', { class: 'lead' }, tr('card.tapped', { d: Math.round(R.tapped / 10) * 10 })) : null,
      sec('what', 'what'), sec('see', 'see'), sec('role', 'role'), sec('fluid', 'fluid'),
      h('div', { class: 'meters' }, meter(tr('card.porosity'), u.flow.por), meter(tr('card.permeability'), u.flow.perm)), h('p', { class: 'live-n' }, tr('card.scaleNote')), sec('bit', 'bit'),
      h('div', { class: 'links' }, h('button', { type: 'button', class: 'link', onclick: () => openDrill(startOf(k)) }, icon('next'), h('span', {}, h('b', {}, tr('card.drill'))))),
    ], [btn(tr('card.all'), () => setTab('rocks'), '', 'prev'), btn(tr('card.core'), () => openCore(k), 'main', 'eye')]];
  }
  function shapeList() {
    return [[h('h2', {}, tr('tabs.shapes')), h('p', { class: 'lead' }, tr('shapes.lead')),
      h('div', { class: 'links' }, SHAPES.map((id) => h('button', { type: 'button', class: 'link', data: { shape: id }, onclick: () => openShape(id) }, icon('next'), h('span', {}, h('b', {}, tr(`shapes.${id}.name`)), tr(`shapes.${id}.short`)))))],
    [btn(tr('surface'), leave, '', 'prev')]];
  }
  function openShape(id) { setTab('shapes', -1, id); voice.narrate(['name', 'what', 'see', 'oil'].map((k) => tr(`shapes.${id}.${k}`)).join('. ').replace(/\.\./g, '.')); }
  function shapeCard(id) {
    const n = SHAPES.indexOf(id);
    return [[h('h2', {}, tr(`shapes.${id}.name`)), ...['what', 'see', 'oil'].flatMap((k) => [h('h3', {}, tr('shapes.' + k)), h('p', {}, tr(`shapes.${id}.${k}`))])],
      [btn(tr('shapes.all'), () => setTab('shapes'), '', 'prev'), n + 1 < SHAPES.length ? btn(tr('shapes.next'), () => openShape(SHAPES[n + 1]), 'main', 'next') : btn(tr('tabs.well'), () => setTab('well'), 'main', 'next')]];
  }

  // ------------------------------------------------------------ the well and its logs
  const LOG_H = 300;
  const INK = { gamma: '#7be08f', res: '#ff9f6b', dens: '#8fc7ff', sonic: '#e7a6ff' };
  function drawLogs(canvas) {
    const W = Math.max(220, canvas.clientWidth || 300), k = Math.min(2, devicePixelRatio || 1), g = canvas.getContext('2d');
    canvas.width = Math.round(W * k);
    canvas.height = Math.round(LOG_H * k);
    g.scale(k, k);
    const Y = (m) => (m / WELL_LENGTH) * LOG_H, left = 40, rock = 34, x0 = left + rock + 6, w = (W - x0) / TRACKS.length;
    const atlas = geo().atlas, tw = atlas.width / 4, th = atlas.height / 3;
    g.fillStyle = '#0c1218';
    g.fillRect(0, 0, W, LOG_H);
    g.font = '11px system-ui, sans-serif';
    g.textBaseline = 'middle';
    for (const v of INTERVALS) {
      const y = Y(v.from), hh = Y(v.to) - y, s = th * 0.8;
      g.drawImage(atlas, (v.i % 4) * tw + 4, Math.floor(v.i / 4) * th + 4, s, Math.min(th - 8, (s * hh) / rock), left, y, rock, hh);
      g.strokeStyle = 'rgba(255,255,255,.16)';
      g.beginPath();
      g.moveTo(left, y);
      g.lineTo(W, y);
      g.stroke();
    }
    g.fillStyle = '#9fb0be';
    for (let m = 0; m < WELL_LENGTH; m += 250) { g.textAlign = 'right'; g.fillText(String(m), left - 5, Math.max(7, Y(m))); }
    TRACKS.forEach((id, n) => {
      const x = x0 + n * w;
      g.strokeStyle = 'rgba(255,255,255,.1)';
      g.strokeRect(x + 1, 0.5, w - 3, LOG_H - 1);
      g.strokeStyle = INK[id];
      g.lineWidth = 1.5;
      g.beginPath();
      for (let y = 0; y <= LOG_H; y += 0.5) { const v = logAt((y / LOG_H) * WELL_LENGTH)[id]; g[y ? 'lineTo' : 'moveTo'](x + 3 + v * (w - 7), y); }
      g.stroke();
      g.lineWidth = 1;
    });
    drawBrand(g, W - 8, LOG_H - 8, 11, 'rgba(231,237,243,.72)');
  }
  function readouts(md) {
    const p = wellAt(md), i = intervalAt(md).i, deg = Math.round((p.inc * 180) / Math.PI);
    return [[tr('well.rock'), unitText(i, 'short')], [tr('well.along'), metres(md)], [tr('well.below'), metres(p.d)], [tr('well.angle'), deg ? tr('well.degrees', { n: deg }) : tr('well.vertical')]];
  }
  function wellPanel() {
    const cells = readouts(R.md).map(([name, v]) => { const b = h('b', {}, v); return { b, el: h('div', { class: 'rd' }, h('span', {}, name), b) }; });
    const canvas = h('canvas', { class: 'log', style: `height:${LOG_H}px`, role: 'img', 'aria-label': tr('well.logs') });
    const mark = h('i', { class: 'log-at' });
    const move = (md) => {
      R.md = Math.max(0, Math.min(WELL_LENGTH, md));
      geo().block.setMd(R.md);
      const at = words.find((w) => w.key === 'bit'), shoe = words.find((w) => w.key === 'shoe');
      if (at) { const p = geo().block.pointAt(R.md); at.pos = [p[0] + 0.9, p[1], p[2] + 0.3]; }
      if (shoe) shoe.off = R.md <= SHOE;
      readouts(R.md).forEach(([, v], n) => { cells[n].b.textContent = v; });
      mark.style.top = (R.md / WELL_LENGTH) * 100 + '%';
    };
    const s = slider(tr('well.slider'), { min: 0, max: Math.floor(WELL_LENGTH), step: 5, value: Math.round(R.md), text: (v) => metres(v) }, move);
    const jump = (md) => { move(md); s.el.value = R.md; s.out.textContent = metres(R.md); };
    canvas.addEventListener('click', (e) => { const r = canvas.getBoundingClientRect(); jump(((e.clientY - r.top) / r.height) * WELL_LENGTH); });
    R.jump = jump;
    jump(R.md);
    s.el.addEventListener('pointerdown', () => setDive(false));
    R.diveBtn = btn('', () => setDive(!R.dive), '', 'dive');
    setDive(R.dive);
    requestAnimationFrame(() => { if (canvas.isConnected) drawLogs(canvas); });
    return [[h('h2', {}, tr('tabs.well')), h('p', { class: 'lead' }, tr('well.lead')), atSea() ? h('p', { class: 'live-n' }, tr('well.datum')) : null, h('div', { class: 'row' }, R.diveBtn), s.box, h('div', { class: 'ops-read' }, cells.map((c) => c.el)),
      h('ul', { class: 'legend' }, ['real', 'planned', 'lined', 'open', 'heavy'].map((k) => h('li', { class: 'lg-' + k }, tr('well.key.' + k)))),
      h('h3', {}, tr('well.logs')), h('div', { class: 'log-names' }, TRACKS.map((id) => h('span', { style: `color:${INK[id]}` }, tr(`tracks.${id}.name`)))), h('div', { class: 'log-box' }, canvas, mark), h('p', { class: 'live-n' }, tr('well.logsNote')),
      h('details', {}, h('summary', {}, tr('well.logs') + ': ' + tr('well.low') + ' – ' + tr('well.high')), h('dl', {}, TRACKS.map((id) => [h('dt', {}, tr(`tracks.${id}.name`)), h('dd', {}, tr(`tracks.${id}.text`))]))),
      h('h3', {}, tr('well.table')), h('table', { class: 'tops' }, INTERVALS.map((v) => h('tr', {}, h('td', {}, pic(v.i)), h('td', {}, unitText(v.i, 'short')), h('td', {}, metres(v.top)))))],
    [btn(tr('surface'), leave, '', 'prev'), btn(tr('well.inside'), () => openHole(R.md), 'main', 'next')]];
  }
  /** Down the well from the rig to the bit: the camera rides along the hole. */
  function setDive(on) {
    if (on && !R.dive && R.md > WELL_LENGTH - 5) R.jump(0);
    const was = R.dive;
    R.dive = on;
    R.diveBtn.lastChild.textContent = tr(on ? 'well.pause' : 'well.ride');
    if (on && !was) voice.narrate(tr('well.rideText'));
    if (was && !on) aim();
  }
  function ride(dt) {
    const was = intervalAt(R.md);
    R.jump(R.md + dt * DIVE);
    const [x, y, z] = geo().block.pointAt(R.md), now = intervalAt(R.md);
    if (now !== was) voice.narrate(unitText(now.i, 'name'));
    if (R.md >= WELL_LENGTH) { setDive(false); return; }
    // from the whole picture close to the well and along with it
    const k = Math.min(1, R.md / 160), e = k * k * (3 - 2 * k), v = geo().views.geo.section, mix = (a, b) => a + (b - a) * e, target = [mix(v.target[0], x), mix(v.target[1], y - 1), 0];
    director.flyFit({ pos: [target[0] - 5 * e + mix(v.pos[0] - v.target[0], 0), target[1] + 2.5 * e, target[2] + z + 30], target, w: mix(v.w, 20), h: mix(v.h, 17) }, 0);
  }

  // ------------------------------------------------------------ the well from inside
  // One hole, drawn straight and far too wide; rocks, depths and the bit are those of the block.
  const STAYS = new Set(['casing', 'cement', 'open', 'pipe']);
  const shoeAt = Math.round(SHOE / 10) * 10;
  const deepEnough = (md) => Math.max(8, Math.min(WELL_LENGTH, md));
  function openHole(md = null, { zoom = 'whole', part = null } = {}) {
    const first = () => {
      R.md = deepEnough(md !== null && md > 1 ? md : R.md > 1 ? R.md : WELL_LENGTH);
      Object.assign(R, { zoom: part ? 'whole' : zoom, part, dig: false, said: null, holeKey: '' });
      scene.well.run = { flow: 1, turning: false };
      scene.well.setDepth(R.md);
      drawHole();
      aim(0);
      if (part) { showPart(part); return; }
      voice.narrate(tr('hole.lead'));
      // on an upright phone the whole well is a thin line: from there on to the bit
      if (tall() && zoom === 'whole') { R.zoom = 'bit'; drawHole(); aim(2.6); }
    };
    if (geo() && R.on) go('well', first); else open('well', first);
  }
  function holeView(seconds) {
    const v = scene.well.sizes, p = R.part && scene.well.points()[R.part];
    if (p) look({ pos: [p[0] + 3.2, p[1] + 1.6, 12], target: [p[0] * 0.4, p[1], 0], w: 5.6, h: 6.4 }, seconds);
    else if (R.zoom === 'bit') look({ pos: [3.4, v.bitBottom + 5, 13], target: [0, v.bitBottom + 2.4, 0], w: 6.5, h: 9 }, seconds);
    else if (R.zoom === 'top') look({ pos: [3.4, -5.4, 15], target: [0, -8.2, 0], w: 7, h: 12 }, seconds);
    else look({ pos: WELL_VIEW.pos, target: WELL_VIEW.target, w: 12, h: 30 }, seconds);
  }
  const partText = (id, field) => tr(`hole.parts.${id}.${field}`);
  function showPart(id) {
    R.part = id;
    const p = scene.well.points()[id] || id === 'mud' || id === 'cuttings';
    if (!p) { R.part = null; drawHole(); holeSay(() => tr('hole.notYet', { n: shoeAt })); return; }
    drawHole();
    if (scene.well.points()[id]) aim(); else { R.zoom = 'bit'; const keep = R.part; R.part = null; aim(); R.part = keep; }
    $('sheetBody').scrollTop = 0;
    voice.narrate(partText(id, 'name') + '. ' + partText(id, 'text'));
  }
  function holeCells(md) {
    const p = wellAt(md);
    return [[tr('drill.rock'), unitText(intervalAt(md - 1e-6).i, 'short')], [tr('well.along'), metres(md)], [tr('well.below'), metres(p.d)], [tr('hole.section'), tr(md > SHOE + 1 ? 'hole.cased' : 'hole.wide')]];
  }
  function drawHole() {
    const cells = holeCells(R.md).map(([name, v]) => { const b = h('b', {}, v); return { b, el: h('div', { class: 'rd' }, h('span', {}, name), b) }; });
    const e = { say: h('p', { class: 'event', role: 'status', hidden: true }) };
    const s = slider(tr('hole.slider'), { min: 10, max: Math.floor(WELL_LENGTH), step: 5, value: Math.round(R.md), text: (v) => metres(v) }, (v) => { setDig(false); moveHole(v); });
    R.els = null;
    R.hole = { ...e, cells, s };
    e.run = btn('', () => setDig(!R.dig), 'main', 'next');
    R.hole.run = e.run;
    const card = R.part ? h('div', { class: 'live' }, h('p', { class: 'live-t' }, partText(R.part, 'name')), h('p', { style: 'margin:0' }, partText(R.part, 'text'))) : null;
    show('geohole', tr('hole.kicker'), [e.say, card, s.box, h('div', { class: 'ops-read' }, cells.map((c) => c.el)),
      seg(tr('views.label'), [['whole', tr('hole.views.whole')], ['top', tr('hole.views.top')], ['bit', tr('hole.views.bit')]], R.part ? '' : R.zoom, (id) => { R.zoom = id; R.part = null; drawHole(); aim(); }),
      R.part ? null : h('h2', {}, tr('hole.title')), R.part ? null : h('p', { class: 'lead' }, tr('hole.lead')),
      h('h3', {}, tr('hole.list')), h('div', { class: 'links' }, PARTS.map((id) => h('button', { type: 'button', class: 'link', data: { part: id }, 'aria-pressed': String(id === R.part), onclick: () => showPart(id) }, icon('eye'), h('span', {}, h('b', {}, partText(id, 'name')), partText(id, 'short'))))),
      h('h3', {}, tr('hole.order')), h('p', {}, tr('hole.orderText')), h('p', { class: 'note' }, tr('hole.scale', { n: Math.round(mdAt(TUBE.top - 1)) }) + ' ' + tr('note'))],
    [btn(tr('hole.block'), () => openBlock('well'), '', 'prev'), e.run], drawHole);
    if (R.said) { const make = R.said; e.say.textContent = make(); e.say.hidden = false; }
    setDig(R.dig);
    holeLabels();
    syncButtons();
  }
  function moveHole(md) {
    const was = R.md, y = scene.well.sizes.bitBottom;
    R.md = deepEnough(md);
    scene.well.setDepth(R.md);
    // what hangs near the bit goes along with it, and so does the camera
    if (R.part ? !STAYS.has(R.part) : R.zoom === 'bit') director.lift(scene.well.sizes.bitBottom - y);
    holeCells(R.md).forEach(([, v], n) => { if (R.hole.cells[n].b.textContent !== v) R.hole.cells[n].b.textContent = v; });
    return was;
  }
  const holeSay = (make) => { R.said = make; if (R.hole) { R.hole.say.textContent = make(); R.hole.say.hidden = false; $('sheetBody').scrollTop = 0; } voice.narrate(make()); };
  function setDig(on) {
    if (on && R.md >= WELL_LENGTH - 0.5) moveHole(10);
    R.dig = on;
    if (scene.well.run) scene.well.run.turning = on;
    R.hole.run.lastChild.textContent = tr(on ? 'drill.pause' : 'drill.run');
  }
  function dig(dt) {
    const was = moveHole(R.md + dt * DIG * paceAt(drill.bit, R.md)), a = intervalAt(was), b = intervalAt(R.md);
    R.hole.s.el.value = R.md;
    R.hole.s.out.textContent = metres(R.md);
    if (was <= SHOE + 1 && R.md > SHOE + 1) holeSay(() => tr('hole.casingRun', { n: shoeAt }));
    else if (a !== b) holeSay(() => tr('hole.entered', { name: unitText(b.i, 'name'), n: Math.round(b.from) }));
    if (R.md >= WELL_LENGTH) { setDig(false); holeSay(() => tr('drill.end')); }
  }
  function holeLabels() {
    const at = scene.well.points(), v = scene.well.sizes, key = Object.keys(at).join() + R.part + getLang();
    const spot = { rock: (q) => [-14, Math.max(yAt(q.to), -33.5) / 2 + yAt(q.from) / 2, 0.1], depth: (q) => [12, yAt(q.from), 0.1] };
    if (key !== R.holeKey || !words.length) {
      R.holeKey = key;
      labels([
        { text: tr(atSea() ? 'hole.fromSeabed' : 'hole.fromHead'), key: 'head', pos: [0, TUBE.top + 0.5, 0], cls: 'mid' },
        ...Object.keys(at).map((id) => ({ text: partText(id, 'name'), key: 'p-' + id, pos: at[id], cls: id === R.part ? 'strong' : '', tap: () => showPart(id), left: id === 'casing' || id === 'cement' || id === 'open' || id === 'annulus' })),
        ...INTERVALS.map((q) => ({ text: unitText(q.i, 'short'), pos: spot.rock(q), cls: 'rock' + (tall() ? ' edge' : ''), tap: () => openBlock('rocks', { unit: q.i }) })),
        ...INTERVALS.slice(1).map((q) => ({ text: metres(q.from), pos: spot.depth(q), cls: 'rock' + (tall() ? ' far' : '') })),
      ]);
    } else for (const w of words) if (w.key && w.key.startsWith('p-')) w.pos = at[w.key.slice(2)];
    return v;
  }

  // ------------------------------------------------------------ the bit
  const startOf = (k) => (k === 0 ? 2 : INTERVALS[k].from - DRILL.before);
  function openDrill(md = null) {
    const first = () => {
      jumpTo(drill, md !== null && md > 1 ? md : R.md > 1 ? R.md : startOf(3));
      drill.lift = 0;
      geo().bit.reset();
      R.waiting = null;
      R.near = false;
      drawDrill();
      aim(0);
      setRunning(drill, true);
      update();
      voice.narrate(tr('drill.lead') + ' ' + tr(`drill.${drill.bit}Text`));
    };
    if (geo() && R.on) go('bit', first); else open('bit', first);
  }
  function drawDrill() {
    const rd = (key) => { const b = h('b', { 'data-drill': key }), small = h('small'); return { b, small, el: h('div', { class: 'rd' }, h('span', {}, tr('drill.' + key)), b, small) }; };
    const e = { rock: rd('rock'), depth: rd('depth'), ahead: rd('ahead'), shaker: rd('shaker'), bar: h('i'), say: h('p', { class: 'event', role: 'status', hidden: true }), about: h('p') };
    e.run = btn('', () => { if (drill.lifted) { setLifted(drill, false); aim(); } setRunning(drill, !drill.running) || drill.lift > 0; if (!drill.running && drill.lift > 0) R.runAfter = true; update(); }, 'main');
    e.lift = btn('', () => { R.runAfter = false; setLifted(drill, !drill.lifted); aim(); say(drill.lifted ? tr('drill.lifted') + ' ' + tr(`drill.${drill.bit}Mark`) : ''); update(); });
    e.next = btn(tr('drill.next'), () => { const md = beforeNext(drill.md); if (md === null) return; jumpTo(drill, md); drill.lift = 0; geo().bit.reset(); R.waiting = null; say(''); aim(); setRunning(drill, true); update(); });
    R.els = e;
    e.bits = seg(tr('drill.bitLabel'), ['pdc', 'cone'].map((id) => [id, tr('drill.' + id)]), drill.bit, (id) => { setBit(drill, id); drawDrill(); if (drill.lifted) say(tr('drill.lifted') + ' ' + tr(`drill.${id}Mark`)); });
    show('geobit', tr('drill.kicker'), [e.say, h('div', { class: 'ops-read' }, e.rock.el, e.ahead.el, e.depth.el, e.shaker.el),
      h('div', { class: 'meter' }, h('span', {}, tr('drill.speed')), h('b'), h('i', { class: 'share' }, e.bar)), e.bits, h('p', {}, tr(`drill.${drill.bit}Text`)),
      seg(tr('drill.viewLabel'), [['front', tr('drill.front')], ['close', tr('drill.close')]], R.near ? 'close' : 'front', (id) => { R.near = id === 'close'; drawDrill(); aim(); }),
      h('div', { class: 'links' }, h('button', { type: 'button', class: 'link', onclick: () => openCore(INTERVALS.indexOf(intervalAt(drill.md))) }, icon('eye'), h('span', {}, h('b', {}, tr('drill.samples')))), h('button', { type: 'button', class: 'link', onclick: () => { R.md = drill.md; openBlock('well'); } }, icon('map'), h('span', {}, h('b', {}, tr('drill.map'))))),
      h('p', { class: 'live-n' }, tr('drill.speedNote')), h('details', {}, h('summary', {}, tr('drill.why')), h('p', {}, tr('drill.whyText'))), h('p', { class: 'note' }, tr('note'))], [e.run, e.lift, e.next], () => { drawDrill(); });
    if (R.said) say(R.said(), false);
    update();
    syncButtons();
  }
  function say(text, narrate = true) {
    const e = R.els;
    if (!e) return;
    e.say.textContent = text;
    e.say.hidden = !text;
    if (!text) R.said = null;
    if (text) $('sheetBody').scrollTop = 0;
    if (text && narrate) voice.narrate(text);
  }
  /** A message that can be said again in another language. */
  const message = (make) => { say(make()); R.said = make; };
  function update() {
    const e = R.els;
    if (!e) return;
    const v = drillView(drill), set = (r, b, small = '') => { if (r.b.textContent !== b) r.b.textContent = b; if (r.small.textContent !== small) r.small.textContent = small; };
    const two = v.face.above !== v.face.below;
    set(e.rock, unitText(v.unit, 'short'), two ? tr('drill.both', { a: lower(v.face.above), b: lower(v.face.below) }) : '');
    set(e.depth, metres(v.md, 1));
    set(e.ahead, v.next ? unitText(v.next.i, 'short') : tr('drill.aheadNone'), v.next ? tr('drill.aheadIn', { n: v.next.togo.toFixed(v.next.togo < 10 ? 1 : 0) }) : '');
    set(e.shaker, unitText(v.shaker.unit, 'short'), tr('drill.fromDepth', { n: v.shaker.md.toFixed(1) }));
    e.shaker.el.classList.toggle('late', v.shaker.late);
    e.bar.style.width = Math.round(v.pace * 100) + '%';
    const run = tr(v.running ? 'drill.pause' : 'drill.run');
    if (e.run.lastChild.textContent !== run) e.run.lastChild.textContent = run;
    const lift = tr(v.lifted ? 'drill.lower' : 'drill.lift');
    if (e.lift.lastChild.textContent !== lift) e.lift.lastChild.textContent = lift;
    e.run.disabled = v.done;
    e.next.disabled = !v.next;
  }
  function drillEvents() {
    for (const ev of drill.events.splice(0)) {
      R.waiting = ev.i;
      const old = drillView(drill).shaker.unit;
      message(() => tr('drill.entered', { name: unitText(ev.i, 'name') }) + ' ' + tr('drill.late', { old: lower(old) }));
    }
    const v = drillView(drill);
    if (R.waiting !== null && v.shaker.unit === R.waiting) { const i = R.waiting; R.waiting = null; message(() => tr('drill.caught', { name: lower(i) })); }
    if (v.done && !R.ended) { R.ended = true; message(() => tr('drill.end')); } else if (!v.done) R.ended = false;
  }

  // ------------------------------------------------------------ core and cuttings
  function openCore(k = 0) {
    const first = () => { setCore(k); aim(0); };
    if (geo() && R.on) go('core', first); else open('core', first);
  }
  function setCore(k) { R.k = Math.max(0, Math.min(INTERVALS.length - 1, k)); geo().core.set(R.k); drawCore(); }
  function curves() { const v = INTERVALS[R.k], at = logAt((v.from + v.to) / 2); return h('div', { class: 'meters' }, TRACKS.map((id) => meter(tr(`tracks.${id}.name`), at[id]))); }
  function drawCore() {
    const q = R.quiz, i = INTERVALS[R.k].i;
    if (q) return drawQuiz();
    show('geocore', tr('core.kicker'), [pic(i, true), h('h2', {}, unitText(i, 'name')), h('p', { class: 'lead' }, where(R.k)), h('p', {}, unitText(i, 'see')),
      h('h3', {}, tr('core.coreTitle')), h('p', {}, tr('core.coreText')), h('h3', {}, tr('core.cutTitle')), h('p', {}, unitText(i, 'cuttings') + ' ' + tr('core.cutText')),
      h('h3', {}, tr('core.logTitle')), h('p', {}, unitText(i, 'log')), curves(),
      h('div', { class: 'links' }, h('button', { type: 'button', class: 'link', onclick: startQuiz }, icon('hint'), h('span', {}, h('b', {}, tr('core.quiz')))), h('button', { type: 'button', class: 'link', onclick: () => openDrill(startOf(R.k)) }, icon('next'), h('span', {}, h('b', {}, tr('card.drill')))), h('button', { type: 'button', class: 'link', onclick: () => openBlock('rocks', { unit: i }) }, icon('map'), h('span', {}, h('b', {}, tr('drill.map'))))),
      h('p', { class: 'note' }, tr('core.note'))],
    [btn(tr('core.prev'), () => setCore(R.k - 1), R.k ? '' : 'off', 'prev'), btn(tr('core.next'), () => setCore(R.k + 1), 'main', 'next')], drawCore);
    const [prev, next] = $('sheetActions').children;
    prev.disabled = R.k === 0;
    next.disabled = R.k === INTERVALS.length - 1;
    coreLabels();
    syncButtons();
    return undefined;
  }
  function startQuiz() {
    R.quiz = { order: shuffle(INTERVALS.map((_, i) => i), rng), n: 0, right: 0, given: null, options: null };
    ask();
  }
  function ask() {
    const q = R.quiz, k = q.order[q.n % q.order.length];
    Object.assign(q, { given: null, options: quizOptions(k, rng) });
    setCore(k);
  }
  function drawQuiz() {
    const q = R.quiz, done = q.given !== null, name = unitText(INTERVALS[R.k].i, 'name');
    show('geocore', tr('core.kicker'), [h('h2', {}, tr('core.quiz')), h('p', {}, tr('core.quizLead')),
      h('div', { class: 'opts' }, q.options.map((o) => h('button', { type: 'button', class: 'opt' + (done ? (o === R.k ? ' right' : o === q.given ? ' wrong' : '') : ''), disabled: done, onclick: () => { q.given = o; q.n += 1; if (o === R.k) q.right += 1; drawQuiz(); voice.narrate(tr(o === R.k ? 'core.right' : 'core.wrong', { name })); } }, unitText(INTERVALS[o].i, 'name')))),
      done ? [h('p', { class: 'feedback ' + (q.given === R.k ? 'ok' : 'bad'), role: 'status' }, tr(q.given === R.k ? 'core.right' : 'core.wrong', { name })), h('p', {}, unitText(INTERVALS[R.k].i, 'see') + ' ' + unitText(INTERVALS[R.k].i, 'log'))] : null,
      curves(), q.n ? h('p', { class: 'progress' }, tr('core.score', { n: q.right, total: q.n })) : null, h('p', { class: 'note' }, tr('core.note'))],
    [btn(tr('core.stop'), () => { R.quiz = null; drawCore(); }), done ? btn(tr('core.again'), ask, 'main', 'next') : null], drawQuiz);
    coreLabels();
    syncButtons();
  }

  // ------------------------------------------------------------ words in the picture
  let words = []; // [{ el, pos, w }]
  const out = [];
  function labels(list) {
    words = list.map((l) => { const el = h(l.tap ? 'button' : 'span', { class: 'geo-label ' + (l.cls || ''), ...(l.tap ? { type: 'button', onclick: l.tap } : {}) }, l.text); return { ...l, el, w: 0 }; });
    box.replaceChildren(...words.map((w) => w.el));
    box.hidden = words.length === 0;
    for (const w of words) w.w = w.el.offsetWidth;
  }
  function blockLabels() {
    const M = 50, b = geo().block, list = [];
    for (const { key, pos } of b.tags()) list.push({ text: tr(`shapes.${R.shape}.${key}`), pos, cls: 'mid ' + (key === 'tag' ? 'strong' : '') });
    if (!R.shape || R.shape === 'unconformity') {
      if (!R.shape && atSea() && R.level === 0) list.push({ text: tr('water', { n: WATER_DEPTH }), pos: [-1480 / M, geo().water / 2, -(R.cut - 6) / M] });
      if (!R.shape) for (const c of b.column(-1480).sort((p, q) => (q.i === R.unit) - (p.i === R.unit) || q.to - q.from - (p.to - p.from))) list.push({ text: unitText(c.i, 'short'), pos: [-1480 / M, -c.d / M, -(R.cut - 6) / M], cls: c.i === R.unit ? 'strong' : '', tap: () => setTab('rocks', c.i) });
      for (let d = 0; d <= BLOCK.depth; d += 500) list.push({ text: metres(d), pos: [BLOCK.x0 / M - 1.9, -d / M, 0], cls: 'scale' });
    }
    if (R.tab === 'well' && !R.shape) {
      const p = b.pointAt, up = ([x, y, z], dx, dy = 0) => [x + dx, y + dy, z + 0.3];
      list.unshift({ text: tr('well.bitHere'), key: 'bit', pos: up(p(R.md), 0.9), cls: 'strong' }, { text: tr('well.shoe'), key: 'shoe', pos: up(p(SHOE), 0.9) }, { text: tr('well.planned'), key: 'plan', pos: up(p(1290, true), 0.6, -0.2), cls: 'plan' });
    }
    labels(list);
  }
  function bitLabels() {
    const w = windowAt(drill.md, 0.8, 0.5), dy = geo().bit.offset(), x = tall() ? -2.6 : -4.4;
    const key = getLang() + w.layers.join();
    if (key !== R.bitKey || !words.length) { R.bitKey = key; labels(w.layers.map((i) => ({ text: unitText(i, 'short'), pos: [x, 0, 1.6], cls: 'strong' + (tall() ? ' edge' : '') }))); }
    w.layers.forEach((i, n) => {
      const top = n ? w.limits[n - 1] : -0.62, base = n < w.limits.length ? w.limits[n] : 0.36;
      const mid = Math.max(-0.62, Math.min(0.36, (Math.max(top, -0.72) + Math.min(base, 0.46)) / 2));
      words[n].pos = [x, -mid * 10 - x * Math.tan(w.tilts[n]) * (n ? 1 : 0.6) + dy, -x * 0.48];
    });
  }
  function coreLabels() {
    const dish = tall() ? [0, 0.4, 2.2] : [5.55, 0.4, -1.75];
    labels([{ text: tr('core.coreTitle'), pos: [0, 0.8, -2.05], cls: 'mid strong' }, { text: tr('core.cutTitle'), pos: dish, cls: 'mid strong' }]);
  }
  function placeLabels() {
    if (!words.length) return;
    scene.project(words.map((w) => w.pos), out);
    const { width, height } = scene.viewport, top = $('underBar').lastElementChild.getBoundingClientRect().bottom + 4, sh = $('sheet').getBoundingClientRect(), below = sh.width > width * 0.7;
    const right = below ? width : sh.left, bottom = below ? sh.top : height; // the panel covers the rest
    const items = words.map((w, i) => { const p = out[i], at = ((p.x + 1) / 2) * width, y = ((1 - p.y) / 2) * height, c = w.cls || '';
      if (w.off) return { ok: false };
      const x = /edge/.test(c) ? 8 : /far/.test(c) ? right - w.w - 8 : w.left ? Math.max(4, at - w.w - 6) : /mid/.test(c) ? Math.max(4, Math.min(right - w.w - 4, at - w.w / 2)) : c === 'scale' ? at - w.w : Math.max(4, at);
      return { x, y, w: w.w, ok: !p.behind && y > top && y < bottom - 8 && at > -20 && at < right + 20 }; });
    const free = keepApart(items);
    items.forEach((q, i) => { words[i].el.style.transform = `translate(${q.x.toFixed(1)}px,${(q.y - 11).toFixed(1)}px)`; words[i].el.style.visibility = free[i] ? '' : 'hidden'; });
  }

  return {
    openBlock, openHole, openDrill, openCore, openShape: (id) => openBlock('shapes', { shape: id }), halt, leave,
    /** The switch in the language that was just chosen. */
    drawBar,
    get running() { return R.on; }, get loading() { return !geo(); }, state: R, drill,
    /** Camera back to the standard view of what is open. */
    lookAgain() { if (R.on) aim(0.9); },
    tapAt(x, y) {
      if (scene.stage !== 'geo') return;
      const hit = scene.geo.pick(x, y);
      if (!hit || hit.unit < 0) return;
      const shape = R.shape;
      R.tab = 'rocks';
      R.unit = hit.unit;
      R.shape = null;
      R.tapped = hit.d;
      if (shape) geo().block.setStructure(null);
      geo().block.showWell(true);
      geo().block.setUnit(hit.unit);
      drawBlock();
      voice.narrate(unitText(hit.unit, 'name') + '. ' + unitText(hit.unit, 'what'));
    },
    /** Every frame. */
    frame(dt) {
      if (!R.on || !geo()) return;
      if (scene.stage === 'bit') {
        advanceDrill(drill, dt);
        if (R.runAfter && drill.lift === 0) { R.runAfter = false; setRunning(drill, true); update(); }
        R.since += dt;
        if (R.since > DRAW_EVERY) { R.since = 0; R.md = drill.md; drillEvents(); update(); }
        bitLabels();
      }
      if (scene.stage === 'geo' && R.dive) ride(dt);
      if (scene.stage === 'well' && R.hole) { if (R.dig) dig(dt); holeLabels(); }
      placeLabels();
    },
  };
}
