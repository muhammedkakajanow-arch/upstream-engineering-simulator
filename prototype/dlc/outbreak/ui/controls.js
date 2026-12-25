// Input of the game: a stick and buttons for fingers, keys and mouse on a computer. It only collects what
// the player wants; index.js hands it to the walking of the simulator and to the rules.
export function createControls({ look, stick, knob, buttons, onUse, onRelease, onKey }) {
  const keys = new Set(), want = { x: 0, y: 0, turn: { x: 0, y: 0 }, run: false, quiet: false, torch: false, hold: false };
  const off = [], on = (el, type, fn, opts) => { el.addEventListener(type, fn, opts); off.push(() => el.removeEventListener(type, fn, opts)); };
  // looking around: one finger anywhere outside the controls
  let finger = null;
  on(look, 'pointerdown', (e) => { if (finger) return; finger = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { look.setPointerCapture(e.pointerId); } catch (err) { /* the pointer is gone already */ } });
  on(look, 'pointermove', (e) => {
    if (!finger || e.pointerId !== finger.id) return;
    want.turn.x += (finger.x - e.clientX) * 0.0052;
    want.turn.y += (finger.y - e.clientY) * 0.0052;
    finger.x = e.clientX;
    finger.y = e.clientY;
  });
  const lift = (e) => { if (finger && e.pointerId === finger.id) finger = null; };
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) on(look, t, lift);
  // the stick
  let thumb = null;
  const push = (e) => {
    const r = stick.getBoundingClientRect(), R = r.width / 2;
    let x = (e.clientX - r.left - R) / (R * 0.8), y = (e.clientY - r.top - R) / (R * 0.8);
    const l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; }
    Object.assign(want, { x, y: -y });
    knob.style.transform = `translate(${x * R * 0.55}px, ${y * R * 0.55}px)`;
  };
  on(stick, 'pointerdown', (e) => { thumb = e.pointerId; try { stick.setPointerCapture(e.pointerId); } catch (err) { /* as above */ } push(e); e.preventDefault(); });
  on(stick, 'pointermove', (e) => { if (e.pointerId === thumb) push(e); });
  const rest = (e) => { if (e.pointerId !== thumb) return; thumb = null; want.x = want.y = 0; knob.style.transform = ''; };
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) on(stick, t, rest);
  // buttons
  const show = () => { buttons.run.classList.toggle('down', want.run); buttons.quiet.setAttribute('aria-pressed', String(want.quiet)); };
  const press = (el, down, up) => {
    on(el, 'pointerdown', (e) => { try { el.setPointerCapture(e.pointerId); } catch (err) { /* as above */ } down(); e.preventDefault(); });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) on(el, t, () => up());
  };
  press(buttons.run, () => { want.run = true; want.quiet = false; show(); }, () => { want.run = keys.has('run'); show(); });
  on(buttons.quiet, 'click', () => { want.quiet = !want.quiet; show(); });
  on(buttons.torch, 'click', () => onKey('torch'));
  let used = false;
  const down = () => { if (want.hold) return; want.hold = true; used = true; onUse(); }, up = () => { want.hold = false; onRelease(); };
  press(buttons.act, down, up);
  on(buttons.act, 'click', (e) => { if (!used && e.detail === 0) onUse(); used = false; }); // screen readers and the Enter key
  // keyboard
  const KEY = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', KeyD: 'r', ArrowLeft: 'L', ArrowRight: 'R' };
  on(window, 'keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Escape') { e.preventDefault(); if (!e.repeat) onKey('escape'); return; }
    if (KEY[e.code]) { keys.add(KEY[e.code]); if (e.code.startsWith('Arrow')) e.preventDefault(); }
    if (e.key === 'Shift') { keys.add('run'); want.run = true; want.quiet = false; show(); }
    if (e.repeat) return;
    if (e.code === 'KeyE') down();
    if (e.code === 'KeyF') onKey('torch');
    if (e.code === 'KeyQ') onKey('alt');
    if (e.code === 'KeyC') { want.quiet = !want.quiet; show(); }
    if (e.code === 'KeyN') onKey('notebook');
    if (e.code === 'KeyV') onKey('view');
    if (/^Digit[1-9]$/.test(e.code)) onKey('option', Number(e.code.slice(5)) - 1);
  });
  on(window, 'keyup', (e) => { keys.delete(KEY[e.code]); if (e.key === 'Shift') { keys.delete('run'); want.run = false; show(); } if (e.code === 'KeyE') up(); });
  const release = () => { keys.clear(); finger = thumb = null; Object.assign(want, { x: 0, y: 0, run: false, hold: false }); knob.style.transform = ''; show(); };
  on(window, 'blur', release);
  return {
    release,
    /** Once per picture: { forward, right, run, quiet, hold, dx, dy } */
    read(dt) {
      const f = (keys.has('f') ? 1 : 0) - (keys.has('b') ? 1 : 0) + want.y, r = (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0) + want.x;
      const dx = want.turn.x + ((keys.has('L') ? 1 : 0) - (keys.has('R') ? 1 : 0)) * dt * 1.9, dy = want.turn.y;
      want.turn.x = want.turn.y = 0;
      return { forward: f, right: r, run: want.run, quiet: want.quiet && !want.run, hold: want.hold, dx, dy };
    },
    close() { for (const fn of off) fn(); },
  };
}
