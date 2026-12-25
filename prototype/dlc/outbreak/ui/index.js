// The page of the game. It draws what index.js tells it and reports what the player presses. All
// texts come from locales/; words() gives the tables of the present language.
import css from './style.css?inline';

const h = (tag, props = {}, ...kids) => { const el = document.createElement(tag); for (const [k, v] of Object.entries(props)) if (k === 'data') Object.assign(el.dataset, v); else if (k.startsWith('aria-') || k === 'role') el.setAttribute(k, v); else el[k] = v; el.append(...kids.filter((x) => x !== null && x !== undefined && x !== false)); return el; };
const ICON = {
  way: 'M12 3l7 16-7-4-7 4z', torch: 'M8 3h8v5l-2 3v10h-4V11L8 8zM8 7h8', run: 'M14 4a1.6 1.6 0 1 0 .1 0M6 12l4-4 4 2 1 4 4 1M11 13l-2 4-5 1M14 14l1 6', quiet: 'M4 13h3l4 4V7L7 11H4zM15 9l5 6M20 9l-5 6',
  wedge: 'M3 18h18L21 9zM8 18v-2M13 18v-4', spray: 'M9 9h6a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V10a1 1 0 0 1 1-1zM12 9V6M9 5h5M14 5l5-2M8 14h8', people: 'M8 11a3 3 0 1 0-.1 0M2 20c0-4 2-6 6-6s6 2 6 6M16 5a3 3 0 0 1 0 6M17 14c3 .4 5 2.4 5 6', aid: 'M4 8h16v11H4zM9 8V5h6v3M12 11v5M9.5 13.5h5', pause: 'M8 5v14M16 5v14', book: 'M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2zM9 9h6M9 13h6',
};
function icon(name) {
  const t = document.createElement('template');
  t.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="${name === 'way' ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${ICON[name]}"/></svg>`;
  return t.content.firstChild;
}

const clock = (t) => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');

/** words(): { ui, ep } of the present language and way to play. ways(): what the start page shows, [{ id, chapter, open, title, save, best }]. on: what the buttons do. */
export function createUi({ root, words, ways, reduced, on }) {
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
  buttons.alt = h('button', { type: 'button', className: 'ob-alt', hidden: true, data: { act: 'alt' }, onclick: () => on.alt() }, icon('wedge'), icon('spray'), el.altText);
  buttons.torch.append(h('span', { className: 'ob-charge' }, el.charge));
  const top = h('button', { type: 'button', data: { act: 'pause' }, onclick: () => on.pause() }, icon('pause')), book = h('button', { type: 'button', data: { act: 'notebook' }, onclick: () => on.notebook() }, icon('book'));
  for (const b of [top, book]) b.firstChild.style.cssText = 'width:24px;height:24px;display:block;margin:auto';
  el.stick = h('div', { className: 'ob-stick' }, el.knob);
  const way = h('div', { className: 'ob-way' }, el.arrow, el.far);
  // Survival: what one has left
  const left = { time: h('b'), strength: h('span', { className: 'ob-strength' }), breath: h('i'), aboard: h('b'), kit: h('span', { className: 'ob-kit' }) };
  const strip = h('div', { className: 'ob-strip', hidden: true }, left.time, left.strength, h('span', { className: 'ob-breath' }, left.breath), h('span', { className: 'ob-aboard' }, icon('people'), left.aboard), left.kit);
  const hud = h('div', { hidden: true },
    h('div', { className: 'ob-top' }, h('div', { className: 'ob-side' }, h('div', { className: 'ob-goal' }, way, h('div', {}, el.goalText, el.place)), strip, el.watch), h('div', { className: 'ob-icons' }, book, top)),
    el.say, el.stick, h('div', { className: 'ob-keys' }, buttons.alt, buttons.act, buttons.quiet, buttons.run, buttons.torch), el.toast);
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

  const start = { share: 0, ready: false, missing: false };
  const drawStart = () => {
    const touch = matchMedia('(pointer: coarse)').matches, bar = h('i');
    bar.style.transform = `scaleX(${start.share})`;
    // each way to play has a save of its own; a chapter opens after the one before it
    const all = ways(), story = all.filter((w) => w.chapter), number = (w) => (story.length > 1 && w.chapter ? ' · ' + fill(U().modes.chapter, { n: w.chapter }) : '');
    const way = (w) => {
      const s = w.save, T = U().modes[w.id], best = !w.chapter && w.best;
      return h('section', { className: 'ob-mode' + (w.open ? '' : ' shut'), data: { mode: w.id } }, h('h2', {}, h('small', { textContent: T.name + number(w) }), w.title), h('p', { textContent: T.lead }),
        best && h('p', { className: 'ob-soft', textContent: fill(U().modes.best, { n: best.saved.length, all: best.all }) + (best.how === 'boat' ? ' · ' + clock(best.late) : '') }),
        !w.open ? h('p', { className: 'ob-soft', textContent: fill(U().modes.shut, { n: w.chapter - 1 }) }) : h('div', { className: 'ob-row' },
          s && btn(fill(s.left === null ? U().start.go : U().start.goLeft, { place: s.place, n: s.left === null ? s.minutes : clock(s.left) }), 'continue', () => on.start(w.id, true), true, { disabled: !start.ready }),
          btn(s ? U().start.over : U().start.new, 'new', () => on.start(w.id, false), !s, { disabled: !start.ready })));
    };
    return card('start', h('h1', { textContent: U().title }), h('p', { textContent: U().start.lead }),
      start.missing && h('p', { className: 'ob-soft', role: 'alert', textContent: U().start.missing }),
      !start.ready && h('div', {}, h('div', { className: 'ob-bar' }, bar), h('p', { className: 'ob-soft', textContent: fill(U().start.loading, { n: Math.round(start.share * 100) }) })),
      h('div', { className: 'ob-modes' }, ...all.map(way)),
      h('div', { className: 'ob-row' }, btn(U().exit, 'exit', () => on.exit())),
      h('p', { className: 'ob-soft', textContent: touch ? U().start.touch : U().start.keys, style: 'margin-top:14px' }), h('p', { className: 'ob-soft', textContent: U().fiction }));
  };
  const text = (title, body, act, fn, extra) => card('', h('h2', { textContent: title }), h('p', { className: 'ob-text', textContent: body }), extra, h('div', { className: 'ob-row' }, btn(act, 'ok', fn, true)));

  function drawBoard(game, onMark) {
    const B = { ...U().board, ...E().board }; // a chapter may have a board of its own
    let picked = null;
    const view = h('div');
    const facts = (id) => game.facts(id);
    const draw = () => {
      const C = E().crew, marks = game.state.marks;
      if (picked) {
        const known = facts(picked);
        view.replaceChildren(h('h2', { textContent: C[picked].name }), h('p', { className: 'ob-soft', textContent: C[picked].job }),
          known.length ? h('ul', { className: 'ob-facts' }, ...known.map((f) => h('li', { textContent: E().fact[f] }))) : h('p', { textContent: B.nothing }),
          h('p', { className: 'ob-soft', textContent: B.how, style: 'margin-top:12px' }),
          h('div', { className: 'ob-marks' }, ...game.episode.marks.map((m) => h('button', { type: 'button', textContent: E().mark[m], disabled: game.full(m, picked), data: { mark: m }, 'aria-pressed': String(marks[picked] === m), onclick: () => { onMark(picked, marks[picked] === m ? null : m); draw(); } }))),
          btn(B.back, 'back', () => { picked = null; draw(); }, true));
      } else view.replaceChildren(h('h2', { textContent: B.title }), h('p', { className: 'ob-soft', textContent: B.hint }),
        h('div', { className: 'ob-tags' }, ...game.crew().map((c) => h('button', { type: 'button', className: 'ob-tag' + (facts(c.id).length && !marks[c.id] ? ' news' : ''), data: { person: c.id, mark: marks[c.id] || '' }, onclick: () => { picked = c.id; draw(); } }, h('i', { textContent: game.episode.crew.indexOf(c) + 1 }), h('span', { textContent: C[c.id].name }), h('small', { textContent: marks[c.id] ? E().mark[marks[c.id]] : C[c.id].job })))),
        btn(U().close, 'ok', () => on.close(), true));
      view.closest('.ob-page')?.scrollTo(0, 0);
    };
    draw();
    return card('wide', view);
  }
  function drawPower(game) {
    const P = { ...U().power, ...E().power }, pick = new Set(game.episode.lines.filter((l) => game.state.power[l])), view = h('div');
    const draw = () => view.replaceChildren(h('h2', { textContent: P.title }), h('p', { textContent: P.hint }),
      h('div', { className: 'ob-lines' }, ...game.episode.lines.map((l) => h('button', { type: 'button', data: { line: l }, 'aria-pressed': String(pick.has(l)), onclick: () => { if (pick.has(l)) pick.delete(l); else if (pick.size < game.episode.choose) pick.add(l); else { pick.delete([...pick][0]); pick.add(l); } draw(); } }, h('b', { textContent: E().line[l].name }), h('small', { textContent: E().line[l].gives }), h('em', { textContent: pick.has(l) ? U().power.on : U().power.off })))),
      h('div', { className: 'ob-row' }, btn(P.apply, 'apply', () => on.power([...pick]), true, { disabled: pick.size !== game.episode.choose }), btn(U().close, 'ok', () => on.close())));
    draw();
    return card('', view);
  }
  function drawNotebook(game) {
    const s = game.state, view = h('div'), rules = game.episode.rules || {}, kit = ['wedge', 'spray', 'aid'].filter((k) => s.kit[k] > 0);
    // Survival: who is still inside, and whom the arrow shows
    const people = () => rules.rescue && h('div', {}, h('p', { className: 'ob-soft', textContent: U().rescue.title }), h('div', { className: 'ob-who' }, ...rules.rescue.map((id) => {
      const is = s.flags['safe:' + id] ? 'safe' : s.flags['lost:' + id] ? 'lost' : s.aim === id ? 'now' : 'inside';
      return h('button', { type: 'button', data: { act: 'aim', person: id, is }, disabled: is === 'safe' || is === 'lost', 'aria-pressed': String(is === 'now'), onclick: () => { on.aim(id); list(); } }, h('b', { textContent: E().crew[id].name }), h('small', { textContent: U().rescue[is] }));
    })));
    const list = () => view.replaceChildren(h('h2', { textContent: U().notebook.title }), h('p', { textContent: s.goal ? E().goal[s.goal] : '' }), ...[people()].filter(Boolean),
      h('p', { className: 'ob-soft', textContent: s.items.length || kit.length ? U().notebook.items : U().notebook.none }),
      h('div', { className: 'ob-bag' }, ...s.items.map((i) => (E().item[i].look ? h('button', { type: 'button', data: { act: 'item', item: i }, textContent: E().item[i].name, onclick: () => { on.examine(i); view.replaceChildren(h('h2', { textContent: E().item[i].name }), h('p', { className: 'ob-text', textContent: E().item[i].look }), btn(U().notebook.back, 'back', list, true)); } }) : h('span', { textContent: E().item[i].name }))),
        ...kit.map((k) => h('span', { textContent: E().item[k].name + ' × ' + s.kit[k] }))),
      h('div', { className: 'ob-row' }, ...s.notes.map((n) => btn(E().note[n].title, 'note', () => { view.replaceChildren(h('h2', { textContent: E().note[n].title }), h('p', { className: 'ob-text', textContent: E().note[n].text }), btn(U().notebook.back, 'back', list, true)); })), btn(U().close, 'ok', () => on.close(), true)));
    list();
    return card('', view);
  }
  /** The buttons under an end: the next chapter, once more, all ways to play, out. */
  const after = (mode, next) => h('div', { className: 'ob-row' }, next && btn(fill(U().modes.next, { n: ways().find((w) => w.id === next).chapter }), 'next', () => on.start(next, false), true), btn(E().end.again, 'new', () => on.start(mode, false), !next), btn(U().modes.back, 'modes', () => on.modes()), btn(U().exit, 'exit', () => on.exit()));
  function drawEnd(r, mode, next) {
    const T = E().end, row = (t) => h('li', { textContent: t }), names = (list) => ({ names: list.map((id) => E().crew[id].name).join(', ') });
    return card('', h('h2', { textContent: T.title }), h('p', { textContent: T[r.electrician] }), h('p', { textContent: T['c' + r.count] }),
      h('ul', { className: 'ob-facts' }, row(r.trace ? T.trace : T.noTrace), r.saved.length > 0 && row(fill(T.saved, names(r.saved))), r.lost.length > 0 && row(fill(T.lost, names(r.lost))), r.alone.includes('santos') && row(T.alone), row(fill(T.marks, { n: r.marked, all: r.known })), row(fill(T.contacts, { n: r.contacts })), row(fill(T.time, { n: r.minutes }))),
      after(mode, next));
  }
  /** The end of a later chapter: what became of everything it tells about (episode.tells), one sentence each; an empty one is left out. */
  function drawChapter(r, mode, next) {
    const T = E().end, row = (t) => h('li', { textContent: t });
    return card('', h('h2', { textContent: T.title }), h('p', { textContent: T.lead }),
      h('ul', { className: 'ob-facts' }, ...Object.entries(r.is).map(([k, v]) => T[k] && T[k][v]).filter(Boolean).map(row), ...Object.entries(r.lists || {}).filter(([, ids]) => ids.length).map(([k, ids]) => row(fill(T.lists[k], { names: ids.map((id) => E().crew[id].name).join(', ') }))), r.known > 0 && row(fill(T.marks, { n: r.marked, all: r.known })), row(fill(T.contacts, { n: r.contacts })), row(fill(T.time, { n: r.minutes }))),
      T.after && h('p', { textContent: T.after }), after(mode, next));
  }
  function drawRescue(r, mode, next) {
    const T = E().end, row = (t) => h('li', { textContent: t }), names = (list) => ({ names: list.map((id) => E().crew[id].name).join(', ') }), late = r.how === 'late';
    return card('', h('h2', { textContent: late ? T.titleLate : T.title }), h('p', { textContent: late ? T.late : r.saved.length === r.all ? T.all : r.saved.length ? T.some : T.none }),
      h('ul', { className: 'ob-facts' }, r.saved.length > 0 && row(fill(T.saved, names(r.saved))), r.lost.length > 0 && row(fill(T.lost, names(r.lost))), r.left.length > 0 && row(fill(T.left, names(r.left))), r.flags.includes('told:odell') && row(T.odell), !late && row(fill(T.time, { n: clock(r.late) })), row(fill(T.contacts, { n: r.contacts })), r.rewinds > 0 && row(fill(T.rewinds, { n: r.rewinds }))),
      after(mode, next));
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
    start(more = {}) { Object.assign(start, more); if (shown === 'start') redraw(); else if (!shown) open('start', drawStart); },
    close,
    pause({ sound, voices, behind, minutes }) {
      open('pause', () => card('', h('h2', { textContent: U().pause.title }), h('p', { className: 'ob-soft', textContent: minutes === null ? U().pause.unsaved : fill(U().pause.saved, { n: minutes }) }),
        h('div', { className: 'ob-row' }, btn(U().pause.go, 'ok', () => on.close(), true), btn(sound() ? U().pause.soundOff : U().pause.soundOn, 'sound', () => { on.sound(); redraw(); }), btn(voices() ? U().pause.voicesOff : U().pause.voicesOn, 'voices', () => { on.voices(); redraw(); }, false, { disabled: !sound() }), btn(behind() ? U().pause.eyes : U().pause.behind, 'view', () => { on.view(); redraw(); }), btn(U().exit, 'exit', () => on.exit()))));
    },
    note(id) { open('note', () => text(E().note[id].title, E().note[id].text, U().close, () => on.close())); },
    board(game, onMark) { open('board', () => drawBoard(game, onMark)); },
    power(game) { open('power', () => drawPower(game)); },
    notebook(game) { open('notebook', () => drawNotebook(game)); },
    /** mode: the way that has ended; next: the chapter that follows, if there is one. */
    end(r, mode, next = null) { open('end', () => (r.mode === 'survival' ? drawRescue : r.chapter ? drawChapter : drawEnd)(r, mode, next)); },
    /** Somebody has got hold of the player for a moment. */
    hurt() { el.edge.classList.remove('hit'); void el.edge.offsetWidth; el.edge.classList.add('hit'); },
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
    /** Once per picture. s: { goal, place, guide: { angle, far, up } | null, target, alt: { kind, label } | null, rescue: what is left in Survival | null, progress, torch, charge, hidden, danger, watch } */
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
      buttons.alt.hidden = !s.alt;
      page.classList.toggle('two', !buttons.alt.hidden);
      buttons.act.classList.toggle('locked', Boolean(t && t.locked && !t.wedged));
      if (s.alt) { set(el.altText, s.alt.label); if (buttons.alt.dataset.kind !== s.alt.kind) { buttons.alt.dataset.kind = s.alt.kind; ['wedge', 'spray'].forEach((k, i) => buttons.alt.children[i].toggleAttribute('hidden', k !== s.alt.kind)); } }
      strip.hidden = !s.rescue;
      if (s.rescue) {
        const r = s.rescue, kit = ['spray', 'aid', 'wedge'].filter((k) => r.kit[k] > 0), key = r.health + '/' + r.most + kit.map((k) => k + r.kit[k]).join();
        set(left.time, clock(r.left));
        strip.classList.toggle('late', r.left < 120);
        strip.classList.toggle('winded', r.winded);
        left.breath.style.transform = `scaleX(${r.breath.toFixed(3)})`;
        set(left.aboard, r.safe + '/' + r.all);
        if (strip.dataset.key !== key) {
          strip.dataset.key = key;
          left.strength.replaceChildren(...Array.from({ length: r.most }, (_, i) => h('i', { className: i < r.health ? 'on' : '' })));
          left.strength.setAttribute('role', 'img');
          left.strength.setAttribute('aria-label', fill(U().rescue.strength, { n: r.health, all: r.most }));
          left.kit.replaceChildren(...kit.map((k) => h('span', { data: { kit: k }, title: E().item[k].name }, icon(k), r.kit[k] > 1 ? String(r.kit[k]) : '')));
        }
      }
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
