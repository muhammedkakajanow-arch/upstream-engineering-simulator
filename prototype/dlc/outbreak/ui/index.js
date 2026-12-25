// The page of the game. It draws what index.js tells it and reports what the player presses. All
// texts come from locales/; words() gives the tables of the present language.
import css from './style.css?inline';

const h = (tag, props = {}, ...kids) => { const el = document.createElement(tag); for (const [k, v] of Object.entries(props)) if (k === 'data') Object.assign(el.dataset, v); else if (k.startsWith('aria-') || k === 'role') el.setAttribute(k, v); else el[k] = v; el.append(...kids.filter((x) => x !== null && x !== undefined && x !== false)); return el; };
const ICON = {
  way: 'M12 3l7 16-7-4-7 4z', torch: 'M8 3h8v5l-2 3v10h-4V11L8 8zM8 7h8', run: 'M14 4a1.6 1.6 0 1 0 .1 0M6 12l4-4 4 2 1 4 4 1M11 13l-2 4-5 1M14 14l1 6', quiet: 'M4 13h3l4 4V7L7 11H4zM15 9l5 6M20 9l-5 6',
  wedge: 'M3 18h18L21 9zM8 18v-2M13 18v-4', pause: 'M8 5v14M16 5v14', book: 'M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2zM9 9h6M9 13h6',
};
function icon(name) {
  const t = document.createElement('template');
  t.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="${name === 'way' ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${ICON[name]}"/></svg>`;
  return t.content.firstChild;
}

/** words(): { ui, ep }. on: what the buttons do. */
export function createUi({ root, words, reduced, on }) {
  const U = () => words().ui, E = () => words().ep;
  const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k]);
  const el = {
    look: h('div', { className: 'ob-look' }), edge: h('div', { className: 'ob-edge' }), dark: h('div', { className: 'ob-dark' }),
    arrow: icon('way'), far: h('span'), goalText: h('span'), place: h('small'),
    watch: h('div', { className: 'ob-watch', hidden: true }), say: h('div', { className: 'ob-say', 'aria-live': 'polite' }), toast: h('div', { className: 'ob-toast', hidden: true, role: 'status' }),
    knob: h('i'), charge: h('i'), prog: h('i'), actText: h('b'), altText: h('b'), camName: h('b'), camTime: h('span'), camKeys: h('div', { className: 'ob-camkeys' }),
  };
  const key = (name) => h('button', { type: 'button', data: { act: name } }, icon(name), h('span'));
  const buttons = { act: h('button', { type: 'button', className: 'ob-act', hidden: true, data: { act: 'use' } }, el.prog, el.actText), torch: key('torch'), run: key('run'), quiet: key('quiet') };
  buttons.alt = h('button', { type: 'button', className: 'ob-alt', hidden: true, data: { act: 'alt' }, onclick: () => on.alt() }, icon('wedge'), el.altText);
  buttons.torch.append(h('span', { className: 'ob-charge' }, el.charge));
  const top = h('button', { type: 'button', data: { act: 'pause' }, onclick: () => on.pause() }, icon('pause')), book = h('button', { type: 'button', data: { act: 'notebook' }, onclick: () => on.notebook() }, icon('book'));
  for (const b of [top, book]) b.firstChild.style.cssText = 'width:24px;height:24px;display:block;margin:auto';
  el.stick = h('div', { className: 'ob-stick' }, el.knob);
  const way = h('div', { className: 'ob-way' }, el.arrow, el.far);
  const hud = h('div', { hidden: true },
    h('div', { className: 'ob-top' }, h('div', { className: 'ob-goal' }, way, h('div', {}, el.goalText, el.place)), h('div', { className: 'ob-icons' }, book, top)),
    el.watch, el.say, el.stick, h('div', { className: 'ob-keys' }, buttons.alt, buttons.act, buttons.quiet, buttons.run, buttons.torch), el.toast);
  // the screen of the cameras: the time goes on while one looks
  const cams = h('div', { className: 'ob-cams', hidden: true }, h('div', { className: 'ob-camhead' }, el.camName, el.camTime), el.camKeys);
  const layer = h('div'); // pages, panels and talks
  const page = h('div', { className: 'ob' + (reduced ? ' still' : '') }, h('style', { textContent: css }), el.look, cams, el.edge, hud, el.dark, layer);
  root.append(page);

  // ------------------------------------------------------------------ pages
  let shown = null, redraw = null;
  function open(kind, draw) { shown = kind; redraw = () => { layer.replaceChildren(draw()); }; redraw(); const b = layer.querySelector('button:not(:disabled)'); if (b && matchMedia('(pointer: fine)').matches) b.focus({ preventScroll: true }); }
  function close() { shown = redraw = null; layer.replaceChildren(); }
  const btn = (text, act, fn, main = false, more = {}) => h('button', { type: 'button', className: 'ob-btn' + (main ? ' main' : ''), textContent: text, data: { act }, onclick: fn, ...more });
  const card = (cls, ...kids) => h('div', { className: 'ob-page' + (cls === 'start' ? ' start' : '') }, h('div', { className: 'ob-card' + (cls === 'wide' ? ' wide' : ''), role: 'dialog', 'aria-modal': 'true' }, ...kids));

  const start = { share: 0, ready: false, save: null };
  const drawStart = () => {
    const touch = matchMedia('(pointer: coarse)').matches, bar = h('i');
    bar.style.transform = `scaleX(${start.share})`;
    return card('start', h('h1', {}, h('small', { textContent: U().title }), E().title), h('p', { textContent: U().start.lead }), h('p', { className: 'ob-soft', textContent: touch ? U().start.touch : U().start.keys }),
      !start.ready && h('div', {}, h('div', { className: 'ob-bar' }, bar), h('p', { className: 'ob-soft', textContent: fill(U().start.loading, { n: Math.round(start.share * 100) }) })),
      h('div', { className: 'ob-row' },
        start.save && btn(fill(U().start.go, { place: E().place[start.save.place] || '', n: start.save.minutes }), 'continue', () => on.start(true), true, { disabled: !start.ready }),
        btn(start.save ? U().start.over : U().start.new, 'new', () => on.start(false), !start.save, { disabled: !start.ready }),
        btn(U().exit, 'exit', () => on.exit())),
      h('p', { className: 'ob-soft', textContent: U().fiction, style: 'margin-top:14px' }));
  };
  const text = (title, body, act, fn, extra) => card('', h('h2', { textContent: title }), h('p', { className: 'ob-text', textContent: body }), extra, h('div', { className: 'ob-row' }, btn(act, 'ok', fn, true)));

  function drawBoard(game, onMark) {
    let picked = null;
    const view = h('div');
    const facts = (id) => game.facts(id);
    const draw = () => {
      const C = E().crew, marks = game.state.marks;
      if (picked) {
        const known = facts(picked);
        view.replaceChildren(h('h2', { textContent: C[picked].name }), h('p', { className: 'ob-soft', textContent: C[picked].job }),
          known.length ? h('ul', { className: 'ob-facts' }, ...known.map((f) => h('li', { textContent: E().fact[f] }))) : h('p', { textContent: U().board.nothing }),
          h('p', { className: 'ob-soft', textContent: U().board.how, style: 'margin-top:12px' }),
          h('div', { className: 'ob-marks' }, ...game.episode.marks.map((m) => h('button', { type: 'button', textContent: E().mark[m], data: { mark: m }, 'aria-pressed': String(marks[picked] === m), onclick: () => { onMark(picked, marks[picked] === m ? null : m); draw(); } }))),
          btn(U().board.back, 'back', () => { picked = null; draw(); }, true));
      } else view.replaceChildren(h('h2', { textContent: U().board.title }), h('p', { className: 'ob-soft', textContent: U().board.hint }),
        h('div', { className: 'ob-tags' }, ...game.episode.crew.map((c, i) => h('button', { type: 'button', className: 'ob-tag' + (facts(c.id).length && !marks[c.id] ? ' news' : ''), data: { person: c.id, mark: marks[c.id] || '' }, onclick: () => { picked = c.id; draw(); } }, h('i', { textContent: i + 1 }), h('span', { textContent: C[c.id].name }), h('small', { textContent: marks[c.id] ? E().mark[marks[c.id]] : C[c.id].job })))),
        btn(U().close, 'ok', () => on.close(), true));
      view.closest('.ob-page')?.scrollTo(0, 0);
    };
    draw();
    return card('wide', view);
  }
  function drawPower(game) {
    const pick = new Set(game.episode.lines.filter((l) => game.state.power[l])), view = h('div');
    const draw = () => view.replaceChildren(h('h2', { textContent: U().power.title }), h('p', { textContent: U().power.hint }),
      h('div', { className: 'ob-lines' }, ...game.episode.lines.map((l) => h('button', { type: 'button', data: { line: l }, 'aria-pressed': String(pick.has(l)), onclick: () => { if (pick.has(l)) pick.delete(l); else if (pick.size < game.episode.choose) pick.add(l); else { pick.delete([...pick][0]); pick.add(l); } draw(); } }, h('b', { textContent: E().line[l].name }), h('small', { textContent: E().line[l].gives }), h('em', { textContent: pick.has(l) ? U().power.on : U().power.off })))),
      h('div', { className: 'ob-row' }, btn(U().power.apply, 'apply', () => on.power([...pick]), true, { disabled: pick.size !== game.episode.choose }), btn(U().close, 'ok', () => on.close())));
    draw();
    return card('', view);
  }
  function drawNotebook(game) {
    const s = game.state, view = h('div');
    const list = () => view.replaceChildren(h('h2', { textContent: U().notebook.title }), h('p', { textContent: s.goal ? E().goal[s.goal] : '' }),
      h('p', { className: 'ob-soft', textContent: s.items.length || s.kit.wedge ? U().notebook.items : U().notebook.none }),
      h('div', { className: 'ob-bag' }, ...s.items.map((i) => (E().item[i].look ? h('button', { type: 'button', data: { act: 'item', item: i }, textContent: E().item[i].name, onclick: () => { on.examine(i); view.replaceChildren(h('h2', { textContent: E().item[i].name }), h('p', { className: 'ob-text', textContent: E().item[i].look }), btn(U().notebook.back, 'back', list, true)); } }) : h('span', { textContent: E().item[i].name }))),
        s.kit.wedge > 0 && h('span', { textContent: E().item.wedge.name + ' × ' + s.kit.wedge })),
      h('div', { className: 'ob-row' }, ...s.notes.map((n) => btn(E().note[n].title, 'note', () => { view.replaceChildren(h('h2', { textContent: E().note[n].title }), h('p', { className: 'ob-text', textContent: E().note[n].text }), btn(U().notebook.back, 'back', list, true)); })), btn(U().close, 'ok', () => on.close(), true)));
    list();
    return card('', view);
  }
  function drawEnd(r) {
    const T = E().end, row = (t) => h('li', { textContent: t }), names = (list) => ({ names: list.map((id) => E().crew[id].name).join(', ') });
    return card('', h('h2', { textContent: T.title }), h('p', { textContent: T[r.electrician] }), h('p', { textContent: T['c' + r.count] }),
      h('ul', { className: 'ob-facts' }, row(r.trace ? T.trace : T.noTrace), r.saved.length > 0 && row(fill(T.saved, names(r.saved))), r.lost.length > 0 && row(fill(T.lost, names(r.lost))), r.alone.includes('santos') && row(T.alone), row(fill(T.marks, { n: r.marked, all: r.known })), row(fill(T.contacts, { n: r.contacts })), row(fill(T.time, { n: r.minutes }))),
      h('div', { className: 'ob-row' }, btn(T.again, 'new', () => on.start(false), true), btn(U().exit, 'exit', () => on.exit())));
  }

  // ------------------------------------------------------------------ radio, captions, notices
  const queue = [];
  let line = null, lineLeft = 0, cap = null, capLeft = 0, toastLeft = 0;
  function nextLine() {
    if (line) line.remove();
    line = null;
    const n = queue.shift();
    if (!n) return;
    line = h('div', { className: 'ob-line' + (n.by === 'self' ? ' self' : '') }, E().who[n.by] && h('b', { textContent: E().who[n.by] }), h('span', { textContent: n.text || E().say[n.id] }));
    el.say.append(line);
    lineLeft = Math.max(3.2, 1.4 + (n.text || E().say[n.id]).length * 0.062);
    if (n.by !== 'self') on.line(n);
  }
  const api = {
    el, buttons, page,
    get shown() { return shown; },
    start(more) { Object.assign(start, more); if (shown === 'start') redraw(); else if (!shown) open('start', drawStart); },
    close,
    pause({ sound, voices, behind, minutes }) {
      open('pause', () => card('', h('h2', { textContent: U().pause.title }), h('p', { className: 'ob-soft', textContent: minutes === null ? U().pause.unsaved : fill(U().pause.saved, { n: minutes }) }),
        h('div', { className: 'ob-row' }, btn(U().pause.go, 'ok', () => on.close(), true), btn(sound() ? U().pause.soundOff : U().pause.soundOn, 'sound', () => { on.sound(); redraw(); }), btn(voices() ? U().pause.voicesOff : U().pause.voicesOn, 'voices', () => { on.voices(); redraw(); }, false, { disabled: !sound() }), btn(behind() ? U().pause.eyes : U().pause.behind, 'view', () => { on.view(); redraw(); }), btn(U().exit, 'exit', () => on.exit()))));
    },
    note(id) { open('note', () => text(E().note[id].title, E().note[id].text, U().close, () => on.close())); },
    board(game, onMark) { open('board', () => drawBoard(game, onMark)); },
    power(game) { open('power', () => drawPower(game)); },
    notebook(game) { open('notebook', () => drawNotebook(game)); },
    end(r) { open('end', () => drawEnd(r)); },
    caught(lost, last) { const T = E().caught; open('caught', () => text(T.title, [T.text, lost && T.lost, last && T.again].filter(Boolean).join('\n\n'), T.go, () => on.wake())); },
    rewind() { const T = E().rewind; open('caught', () => text(T.title, T.text, T.go, () => on.wake())); },
    talk({ id, node, by, options }) {
      open('talk', () => { const T = E().talk[id]; return h('div', { className: 'ob-talk', role: 'dialog' }, h('b', { className: 'who', textContent: E().who[by] }), h('p', { textContent: T[node] }), h('div', { className: 'ob-row' }, ...options.map((o) => btn(T[node + '_' + o], 'option', () => on.choose(o), false, { data: { act: 'option', option: o } })))); });
    },
    option(i) { const b = layer.querySelectorAll('[data-act="option"]')[i]; if (b) b.click(); },
    say(n) { queue.push(n); if (!line && !shown) nextLine(); },
    hush() { queue.length = 0; if (line) line.remove(); line = null; if (cap) cap.remove(); cap = null; },
    caption(id, side) {
      if (cap) cap.remove();
      cap = h('div', { className: 'ob-cap', textContent: (side ? side + ' ' : '') + '[' + E().caption[id] + ']' });
      el.say.prepend(cap);
      capLeft = 1.8;
    },
    toast(t, seconds = 2.8) { el.toast.textContent = t; el.toast.hidden = false; toastLeft = seconds; },
    dark(yes) { el.dark.classList.toggle('on', yes); },
    hud(yes) { hud.hidden = !yes; },
    /** The cameras: list of { id }, now: the one on the screen or null; ringing: a bell is still ringing. */
    cams(list, now, ringing = false) {
      page.classList.toggle('cam', Boolean(now));
      cams.hidden = !now;
      if (!now) return;
      el.camName.textContent = E().cam[now];
      const b = (text, act, fn, more = {}) => h('button', { type: 'button', textContent: text, data: { act }, onclick: fn, ...more });
      el.camKeys.replaceChildren(...list.map((c, i) => b(String(i + 1), 'cam', () => on.cam(c.id), { data: { act: 'cam', cam: c.id }, 'aria-label': E().cam[c.id], 'aria-pressed': String(c.id === now) })),
        b(U().cams.ring, 'ring', () => on.ring(), { disabled: ringing }), b(U().cams.leave, 'camsoff', () => on.cam(null)));
    },
    /** Once per picture. s: { goal, place, guide: { angle, far, up } | null, target, progress, torch, charge, hidden, danger, watch } */
    update(s, dt) {
      el.say.hidden = Boolean(shown); // a page or a talk first, the radio goes on afterwards
      if (!shown && (line ? (lineLeft -= dt) <= 0 : queue.length)) nextLine();
      if (cap && (capLeft -= dt) <= 0) { cap.remove(); cap = null; }
      if (toastLeft > 0 && (toastLeft -= dt) <= 0) el.toast.hidden = true;
      const set = (node, t) => { if (node.textContent !== t) node.textContent = t; };
      set(el.goalText, s.goal ? E().goal[s.goal] : '');
      set(el.place, s.place ? E().place[s.place] : '');
      way.hidden = !s.guide;
      if (s.guide) { el.arrow.style.transform = `rotate(${(-s.guide.angle * 180) / Math.PI}deg)`; set(el.far, s.guide.up ? (s.guide.up > 0 ? '↑ ' : '↓ ') + s.guide.far : s.guide.far); }
      const t = s.target;
      buttons.act.hidden = !t;
      if (t) { set(el.actText, t.label); }
      buttons.alt.hidden = !(t && t.altLabel);
      page.classList.toggle('two', !buttons.alt.hidden);
      buttons.act.classList.toggle('locked', Boolean(t && t.locked && !t.wedged));
      if (t && t.altLabel) set(el.altText, t.altLabel);
      if (!cams.hidden) set(el.camTime, s.clock);
      el.prog.style.transform = `scaleX(${s.progress})`;
      buttons.torch.setAttribute('aria-pressed', String(s.torch));
      el.charge.style.transform = `scaleX(${s.charge})`;
      el.edge.classList.toggle('hide', Boolean(s.hidden));
      el.edge.classList.toggle('danger', s.danger > 0.02);
      el.edge.style.setProperty('--danger', (s.danger * 0.7).toFixed(2));
      el.watch.hidden = !s.watch;
      if (s.watch) set(el.watch, fill(E().watch, { place: E().place[s.watch] }));
    },
    /** The language has changed. */
    words() {
      for (const k of ['torch', 'run', 'quiet']) buttons[k].children[1].textContent = U().keys[k];
      top.setAttribute('aria-label', U().keys.pause);
      book.setAttribute('aria-label', U().keys.notebook);
      if (redraw) redraw();
    },
  };
  api.words();
  return api;
}
