// The ground below the rig (ROADMAP 1f): the block of rocks, the bit at the bottom of the hole, core
// and cuttings. Everything shown comes from src/geo (rocks, structures, well, bit); this module draws
// the panel, sends the choices to the scene and moves the camera. ILLUSTRATIVE (Class C).
// At sea (1g.7) it is the same block with water on top; texts under `geology.sea` take the place of those they replace.
import { h, icon } from '../ui/dom.js';
import { t, has, getLang } from '../i18n/i18n.js';
import { BLOCK, INTERVALS, TRACKS, UNITS, WELL_LENGTH, intervalAt, logAt, wellAt } from '../geo/model.js';
import { DRILL, advanceDrill, beforeNext, createDrill, drillView, jumpTo, setBit, setLifted, setRunning, windowAt } from '../geo/drill.js';
import { shuffle } from '../learn/rng.js';
import { WATER_DEPTH } from '../scene/offshore/layout.js';

export const SHAPES = ['anticline', 'syncline', 'fault', 'unconformity', 'trap'];
const TABS = ['rocks', 'shapes', 'well'];
const DRAW_EVERY = 0.15; // s between two updates of the numbers
const CUT_STEP = 20;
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
  const R = { on: false, token: 0, tab: 'rocks', unit: -1, tapped: null, shape: null, md: INTERVALS[3].to - DRILL.before, view: 'whole', level: 0, cut: 0, k: 0, quiz: null, since: 0, waiting: null, els: null, spin: 0 };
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
      scene.setStage(stage);
      labels([]);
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
    setRunning(drill, false);
    labels([]);
    voice.stop();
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
    if (tab !== 'rocks' || unit >= 0) { R.level = Math.min(R.level, unit < 0 ? 0 : unit); if (tab !== 'rocks') R.cut = 0; b.setCut(R.cut); b.setLevel(R.level); }
    b.setUnit(unit);
    b.setStructure(shape);
    b.showWell(tab !== 'shapes' || shape === 'trap');
    b.setMd(tab === 'well' ? R.md : WELL_LENGTH);
    drawBlock();
    aim(seconds);
  }
  function aim(seconds = 1.4) {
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
      readouts(R.md).forEach(([, v], n) => { cells[n].b.textContent = v; });
      mark.style.top = (R.md / WELL_LENGTH) * 100 + '%';
    };
    const s = slider(tr('well.slider'), { min: 0, max: Math.floor(WELL_LENGTH), step: 5, value: Math.round(R.md), text: (v) => metres(v) }, move);
    canvas.addEventListener('click', (e) => { const r = canvas.getBoundingClientRect(); move(((e.clientY - r.top) / r.height) * WELL_LENGTH); s.el.value = R.md; s.out.textContent = metres(R.md); });
    move(R.md);
    requestAnimationFrame(() => { if (canvas.isConnected) drawLogs(canvas); });
    return [[h('h2', {}, tr('tabs.well')), h('p', { class: 'lead' }, tr('well.lead')), atSea() ? h('p', { class: 'live-n' }, tr('well.datum')) : null, s.box, h('div', { class: 'ops-read' }, cells.map((c) => c.el)),
      h('h3', {}, tr('well.logs')), h('div', { class: 'log-names' }, TRACKS.map((id) => h('span', { style: `color:${INK[id]}` }, tr(`tracks.${id}.name`)))), h('div', { class: 'log-box' }, canvas, mark), h('p', { class: 'live-n' }, tr('well.logsNote')),
      h('details', {}, h('summary', {}, tr('well.logs') + ': ' + tr('well.low') + ' – ' + tr('well.high')), h('dl', {}, TRACKS.map((id) => [h('dt', {}, tr(`tracks.${id}.name`)), h('dd', {}, tr(`tracks.${id}.text`))]))),
      h('h3', {}, tr('well.table')), h('table', { class: 'tops' }, INTERVALS.map((v) => h('tr', {}, h('td', {}, pic(v.i)), h('td', {}, unitText(v.i, 'short')), h('td', {}, metres(v.top)))))],
    [btn(tr('well.core'), () => openCore(INTERVALS.indexOf(intervalAt(R.md))), '', 'eye'), btn(tr('well.drill'), () => openDrill(R.md), 'main', 'next')]];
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
    const { width, height } = scene.viewport, top = $('topBar').getBoundingClientRect().bottom + 4, sh = $('sheet').getBoundingClientRect(), below = sh.width > width * 0.7;
    const right = below ? width : sh.left, bottom = below ? sh.top : height; // the panel covers the rest
    const items = words.map((w, i) => { const p = out[i], at = ((p.x + 1) / 2) * width, y = ((1 - p.y) / 2) * height, c = w.cls || '';
      const x = /edge/.test(c) ? 8 : /mid/.test(c) ? Math.max(4, Math.min(right - w.w - 4, at - w.w / 2)) : c === 'scale' ? at - w.w : Math.max(4, at);
      return { x, y, w: w.w, ok: !p.behind && y > top && y < bottom - 8 && at > -20 && at < right + 20 }; });
    const free = keepApart(items);
    items.forEach((q, i) => { words[i].el.style.transform = `translate(${q.x.toFixed(1)}px,${(q.y - 11).toFixed(1)}px)`; words[i].el.style.visibility = free[i] ? '' : 'hidden'; });
  }

  return {
    openBlock, openDrill, openCore, openShape: (id) => openBlock('shapes', { shape: id }), halt, leave,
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
      placeLabels();
    },
  };
}
