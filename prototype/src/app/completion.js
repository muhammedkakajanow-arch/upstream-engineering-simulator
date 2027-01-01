// «Inspect completion» (ROADMAP 1i) and «Inspect equipment» (1j): the screen around the inspection view of a
// down-hole completion or of a piece of well intervention equipment. Touch first:
// one finger turns, two fingers zoom and move, a tap selects a part; a mouse turns with the left button, moves with
// the right one and zooms with the wheel. The texts come from the `production` and `intervention` namespaces, the
// model and its moving parts from the generated models (src/scene/inspectView.js). Presentation only.
import { h, icon } from '../ui/dom.js';
import { t, onLang } from '../i18n/i18n.js';
import { ASSEMBLIES, CASING_MODES, TOOL_LIBRARY, assemblyText, nextCasing, partNames, partText, sizeOf, sourcesOf } from '../learn/completions.js';
import { createInspectView } from '../scene/inspectView.js';

const TAP_MOVE = 9; // px a finger may move and still count as a tap
const TAP_TIME = 450; // ms

export function createCompletion({ scene, diag = {}, onClose = () => {} }) {
  let view = null, key = null, active = false, loading = false;
  const T = (k, p) => t('production.inspect.' + k, p); // the words of the screen, shared by all assemblies
  const I = (k, p) => t('intervention.inspect.' + k, p);
  const nsOf = (k) => ASSEMBLIES[k].ns;
  const btn = (label, onclick, cls = '', ic = null) => h('button', { type: 'button', class: 'act ' + cls, onclick }, ic ? icon(ic) : null, h('span', {}, label));

  // ------------------------------------------------------------ the screen
  const stage = h('div', { class: 'cv-stage', 'aria-hidden': 'true' });
  const title = h('h2', { class: 'cv-title' });
  const kicker = h('p', { class: 'cv-kicker' });
  const back = btn('', () => close(), 'main cv-back', 'prev');
  const resetBtn = btn('', () => { view.reset(); }, 'cv-tool', 'target');
  const sectionBtn = btn('', () => { view.setSection(!view.state.section); sync(); }, 'cv-tool', 'layers');
  const explodeBtn = btn('', () => { view.setExploded(view.state.explodeTo < 0.5); sync(); }, 'cv-tool', 'map');
  const casingBtn = btn('', () => { view.setCasing(nextCasing(view.state.casing)); sync(); }, 'cv-tool', 'eye');
  const flowBtn = btn('', () => { view.setFlow(!view.state.flow); sync(); }, 'cv-tool', 'next');
  const runBtn = btn('', () => { view.setRunning(!view.state.running); sync(); }, 'cv-tool', 'gear');
  const tools = h('div', { class: 'cv-tools', role: 'toolbar' }, resetBtn, sectionBtn, explodeBtn, casingBtn, flowBtn, runBtn);
  const panel = h('aside', { class: 'cv-panel', role: 'region', 'aria-live': 'polite' });
  const legend = h('div', { class: 'cv-legend', 'aria-hidden': 'true' });
  const phaseLine = h('p', { class: 'cv-phase', hidden: true });
  const tag = h('div', { class: 'cv-tag', hidden: true });
  const hint = h('p', { class: 'cv-hint' });
  const status = h('p', { class: 'cv-status', hidden: true });
  const root = h('section', { id: 'completion', class: 'cv', role: 'dialog', 'aria-modal': 'true', hidden: true },
    stage, h('header', { class: 'cv-top' }, back, h('div', { class: 'cv-head' }, kicker, title)), tools, legend, phaseLine, tag, hint, status, panel);
  document.body.append(root);

  // ------------------------------------------------------------ panel: the assembly, or the selected part
  const field = (label, text) => (text ? [h('h4', {}, label), h('p', {}, text)] : null);
  let list = null;
  function drawPanel() {
    if (!view || !key) return;
    const id = view.state.selected;
    const spec = ASSEMBLIES[key];
    const ids = view.listed();
    const partBtns = ids.map((p) => h('button', { type: 'button', class: 'cv-part', 'aria-pressed': String(p === id), data: { part: p }, onclick: () => choose(p === id ? null : p, true) }, partText(key, p).name));
    list = h('div', { class: 'cv-parts' }, partBtns);
    let top;
    if (id) {
      const x = partText(key, id), names = partNames(key, id), p = view.parts.get(id);
      const src = sourcesOf(key, id);
      const i = ids.indexOf(id);
      top = [
        h('div', { class: 'cv-names' }, h('h3', {}, x.name), h('p', {}, h('span', { class: 'cv-lang' }, 'EN'), ' ', names.en, ' · ', h('span', { class: 'cv-lang' }, 'RU'), ' ', names.ru)),
        h('div', { class: 'cv-row' },
          btn('', () => choose(ids[(i - 1 + ids.length) % ids.length], true), 'cv-step', 'prev'),
          btn(view.state.isolate ? T('showAll') : T('isolate'), () => { view.setIsolate(!view.state.isolate); drawPanel(); }, view.state.isolate ? 'main' : '', 'eye'),
          btn('', () => choose(ids[(i + 1) % ids.length], true), 'cv-step', 'next')),
        field(T('fn'), x.fn), field(T('build'), x.build), field(T('links'), x.links),
        field(T('size'), sizeOf(key, id, p.size)), field(T('material'), x.material), field(T('params'), x.params),
        h('h4', {}, T('drawing')),
        src.length ? h('ul', {}, src.map((s) => h('li', {}, s.title))) : h('p', {}, T('drawingNone')),
      ];
    } else {
      top = [
        h('p', { class: 'cv-none' }, T('none')),
        field(T('principle'), assemblyText(key, 'principle')),
        field(T('config'), assemblyText(key, 'config')),
        library(),
      ];
    }
    const variants = spec.variants ? h('div', { class: 'cv-variants', role: 'group', 'aria-label': I('variant') }, h('h4', {}, I('variant')),
      h('div', { class: 'cv-row' }, spec.variants.map((v) => h('button', { type: 'button', class: 'act cv-variant' + (v === view.state.variant ? ' main' : ''), 'aria-pressed': String(v === view.state.variant), data: { variant: v }, onclick: () => setVariant(v) }, h('span', {}, t(`intervention.${key}.variants.${v}`))))),
      h('p', { class: 'cv-small' }, t(`intervention.${key}.variantNote`))) : null;
    if (variants) top.splice(1, 0, variants);
    panel.replaceChildren(...[top, h('h4', {}, T('parts')), list, h('p', { class: 'note' }, T('note'))].flat(3).filter(Boolean));
    const paths = (view.info.variantFlow && view.info.variantFlow[view.state.variant]) || view.info.flow || {};
    legend.replaceChildren(...spec.flows.filter((f) => paths[f]).map((f) => h('span', { class: 'cv-key cv-' + f }, spec.ns === 'production' ? T('legend.' + f) : I('legend.' + f))));
    if (id) panel.scrollTop = 0;
  }
  // the downhole tools of the service, by what they are run for: a modelled one makes up its toolstring and is shown
  function library() {
    const groups = TOOL_LIBRARY[key];
    if (!groups) return null;
    return h('details', { class: 'cv-library' }, h('summary', {}, I('library')),
      h('p', { class: 'cv-small' }, I('libraryNote')),
      groups.map((g) => [h('h5', {}, t(`intervention.library.${g.group}`)),
        h('ul', {}, g.tools.map((tool) => h('li', {}, tool.part
          ? h('button', { type: 'button', class: 'link cv-tool-link', data: { tool: tool.id }, onclick: () => { if (tool.variant && tool.variant !== view.state.variant) setVariant(tool.variant); choose(tool.part, true); } }, t(`intervention.tools.${tool.id}`))
          : h('span', {}, t(`intervention.tools.${tool.id}`), ' — ', h('i', {}, I('notModelled'))))))]));
  }
  function setVariant(v) {
    view.setVariant(v);
    drawPanel();
    sync();
  }
  function choose(id, fromList = false) {
    view.select(id);
    if (!id && view.state.isolate) view.setIsolate(false);
    if (id && fromList) view.focus(id);
    drawPanel();
    sync();
  }
  function sync() {
    if (!view) return;
    const s = view.state;
    title.textContent = assemblyText(key, 'title');
    kicker.textContent = t(nsOf(key) + '.inspect.kicker');
    back.lastChild.textContent = T('back');
    resetBtn.lastChild.textContent = T('reset');
    sectionBtn.lastChild.textContent = T('section');
    explodeBtn.lastChild.textContent = T('exploded');
    casingBtn.lastChild.textContent = T('casing' + s.casing[0].toUpperCase() + s.casing.slice(1));
    flowBtn.lastChild.textContent = T('flow');
    runBtn.lastChild.textContent = s.running ? T('pause') : T('run');
    sectionBtn.setAttribute('aria-pressed', String(s.section));
    explodeBtn.setAttribute('aria-pressed', String(s.explodeTo > 0.5));
    casingBtn.setAttribute('aria-pressed', String(s.casing !== 'shown'));
    flowBtn.setAttribute('aria-pressed', String(s.flow));
    runBtn.setAttribute('aria-pressed', String(s.running));
    for (const b of [back, resetBtn, sectionBtn, explodeBtn, casingBtn, flowBtn, runBtn]) { b.setAttribute('aria-label', b.lastChild.textContent); b.title = b.lastChild.textContent; } // the words go on a phone on its side
    hint.textContent = T('hint');
    const spec = ASSEMBLIES[key];
    flowBtn.hidden = !spec.flows.length;
    runBtn.hidden = !spec.animation;
    sectionBtn.hidden = spec.section === false;
    legend.hidden = !s.flow;
    const d = diag.completion || (diag.completion = {});
    Object.assign(d, { key, selected: s.selected, section: s.section, exploded: s.explodeTo, casing: s.casing, isolate: s.isolate, running: s.running, flow: s.flow, parts: view.parts.size, variant: s.variant, listed: view.listed().length });
  }
  onLang(() => { if (active) { sync(); drawPanel(); } });

  // ------------------------------------------------------------ input
  const pointers = new Map();
  let gesture = null;
  const pos = (e) => [e.clientX, e.clientY];
  function start(e) {
    if (!view) return;
    try { stage.setPointerCapture(e.pointerId); } catch (err) { /* a pointer the browser no longer tracks: the gesture still works without capture */ }
    pointers.set(e.pointerId, pos(e));
    const mouse = e.pointerType === 'mouse';
    gesture = { tap: pointers.size === 1, at: pos(e), time: performance.now(), pan: mouse && (e.button === 2 || e.shiftKey), moved: 0 };
    if (pointers.size === 2) gesture.two = twoOf();
    if (hint && !hint.hidden) hint.classList.add('cv-fade');
  }
  function twoOf() {
    const [a, b] = [...pointers.values()];
    return { d: Math.hypot(a[0] - b[0], a[1] - b[1]), mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] };
  }
  function move(e) {
    if (!view || !pointers.has(e.pointerId) || !gesture) return;
    const was = pointers.get(e.pointerId), now = pos(e);
    pointers.set(e.pointerId, now);
    const dx = now[0] - was[0], dy = now[1] - was[1];
    gesture.moved += Math.abs(dx) + Math.abs(dy);
    if (gesture.moved > TAP_MOVE) gesture.tap = false;
    if (pointers.size >= 2) {
      const two = twoOf();
      if (gesture.two && two.d > 0 && gesture.two.d > 0) {
        view.zoom(gesture.two.d / two.d);
        view.pan(two.mid[0] - gesture.two.mid[0], two.mid[1] - gesture.two.mid[1]);
      }
      gesture.two = two;
      gesture.tap = false;
    } else if (gesture.pan) view.pan(dx, dy);
    else view.rotate(dx, dy);
  }
  function end(e) {
    if (!pointers.has(e.pointerId)) return;
    pointers.delete(e.pointerId);
    if (gesture && gesture.tap && pointers.size === 0 && performance.now() - gesture.time < TAP_TIME) {
      const r = stage.getBoundingClientRect();
      const id = view.pick(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      choose(id === view.state.selected ? null : id);
    }
    if (pointers.size === 1) gesture = { tap: false, at: [...pointers.values()][0], time: 0, pan: false, moved: TAP_MOVE + 1 };
    else if (!pointers.size) gesture = null;
  }
  stage.addEventListener('pointerdown', start);
  stage.addEventListener('pointermove', move);
  stage.addEventListener('pointerup', end);
  stage.addEventListener('pointercancel', end);
  stage.addEventListener('contextmenu', (e) => e.preventDefault());
  stage.addEventListener('wheel', (e) => { e.preventDefault(); if (view) view.zoom(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
  root.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); close(); }
  });

  // ------------------------------------------------------------ open and close
  async function open(k) {
    if (loading) return false;
    if (!scene.loadInspect) return false;
    loading = true;
    key = k;
    active = true;
    document.body.classList.add('cv-open');
    root.hidden = false;
    panel.replaceChildren();
    legend.replaceChildren();
    title.textContent = assemblyText(k, 'title');
    kicker.textContent = t(nsOf(k) + '.inspect.kicker');
    back.lastChild.textContent = T('back');
    status.hidden = false;
    status.textContent = T('loading');
    tools.hidden = true;
    try {
      if (!view) view = createInspectView({ renderer: scene.renderer, dress: (m) => scene.dress(m), reflections: scene.reflections });
      const loaded = await scene.loadInspect(k);
      if (!active || key !== k) return false;
      view.open(loaded, k);
      diag.completion = { key: k, quality: loaded.quality, files: loaded.files };
      status.hidden = true;
      tools.hidden = false;
      hint.hidden = false;
      hint.classList.remove('cv-fade');
      sync();
      drawPanel();
      back.focus({ preventScroll: true });
      return true;
    } catch (err) {
      diag.completionError = String(err && err.message ? err.message : err);
      status.textContent = T('failed');
      return false;
    } finally {
      loading = false;
    }
  }
  function close() {
    if (!active) return;
    active = false;
    if (view) view.close();
    root.hidden = true;
    tag.hidden = true;
    document.body.classList.remove('cv-open');
    pointers.clear();
    gesture = null;
    const k = key;
    key = null;
    if (diag.completion) diag.completion.closed = true;
    onClose(k);
  }

  // ------------------------------------------------------------ each frame, in place of the world
  function render(dt) {
    if (!view || !view.info) return false;
    if (scene.fit) scene.fit();
    // the part of the picture the panel and the tools cover: the model is framed in the rest
    const r = stage.getBoundingClientRect(), pr = panel.getBoundingClientRect();
    const upright = pr.width > r.width * 0.7;
    const head = root.querySelector('.cv-top').getBoundingClientRect();
    view.setInsets(upright ? 0 : Math.max(0, r.right - pr.left + 8), Math.max(0, r.bottom - tools.getBoundingClientRect().top + 6), Math.max(0, head.bottom - r.top + 6));
    const drawn = view.render(dt);
    const s = view.state;
    const ph = view.phase();
    phaseLine.hidden = !ph || !s.running;
    if (ph) { const txt = ph.key ? I(ph.key) : T(ph.up ? 'phase.up' : 'phase.down'); if (phaseLine.textContent !== txt) phaseLine.textContent = txt; }
    const at = s.selected && view.screenOf(s.selected);
    tag.hidden = !at;
    if (at) {
      const name = partText(key, s.selected).name;
      if (tag.textContent !== name) tag.textContent = name;
      tag.style.transform = `translate(${Math.round(r.left + at[0] * r.width)}px, ${Math.round(r.top + at[1] * r.height)}px)`;
    }
    if (diag.completion) diag.completion.stats = view.stats();
    return drawn;
  }

  return {
    open, close, render,
    get active() { return active; }, get view() { return view; }, get key() { return key; },
    /** for the checks: the buttons by role */
    controls: { back, reset: resetBtn, section: sectionBtn, exploded: explodeBtn, casing: casingBtn, flow: flowBtn, run: runBtn },
    choose: (id) => choose(id, true),
    setVariant: (v) => setVariant(v),
    modes: CASING_MODES,
  };
}
