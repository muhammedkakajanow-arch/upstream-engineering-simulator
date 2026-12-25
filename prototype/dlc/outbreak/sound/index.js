// Sound of the game, made with Web Audio: no files. It plays only while the game runs and ends with it. What reaches the ear is worked out
// in hear.js, voices without words in voice.js. Every sound that matters is also written on the screen (ui/index.js, captions).
// The loudspeaker of a phone gives little below 250 Hz: whatever the player has to hear has a part above that.
import { createRecipes } from './recipes.js';
import { speech } from './voice.js';

const HERE = { v: 1, pan: 0, cut: 16000 };
export const BEDS = ['wind', 'rail', 'sea', 'surf', 'pumps', 'diesel', 'hum', 'buzz', 'air', 'vent', 'fan', 'screens', 'dread'];

export function createSound(win = window) {
  const AC = win.AudioContext || win.webkitAudioContext;
  let ctx = null, on = true, voices = true, master = null, dry = null, small = null, hall = null, beds = null, under = null, brown = null, white = null, recipes = null, heart = 0, wait = 0, talking = null, seed = 1;
  const chance = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; }; // the same row in every game
  const node = (kind, set = {}, params = {}) => { const n = ctx['create' + kind](); Object.assign(n, set); for (const [k, v] of Object.entries(params)) n[k].value = v; return n; };
  const row = (...list) => { for (let i = 1; i < list.length; i++) list[i - 1].connect(list[i]); return list[list.length - 1]; };

  function fillNoise(seconds, soft) {
    const b = ctx.createBuffer(1, Math.round(ctx.sampleRate * seconds), ctx.sampleRate), d = b.getChannelData(0);
    let a = 1, low = 0;
    for (let i = 0; i < d.length; i++) { a = (a * 16807) % 2147483647; const w = (a / 2147483647) * 2 - 1; if (soft) { low = low * 0.96 + w * 0.04; d[i] = low * 7; } else d[i] = w * 0.6; }
    if (soft) for (let i = 0, m = Math.round(ctx.sampleRate * 0.05); i < m; i++) { const k = i / m; d[i] = d[i] * k + d[d.length - m + i] * (1 - k); } // no click where the loop begins again
    return b;
  }
  /** The answer of a room: noise that dies away, darker towards the end. */
  function answer(seconds, dark) {
    const b = ctx.createBuffer(2, Math.round(ctx.sampleRate * seconds), ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let a = 7 + c * 1311, low = 0; for (let i = 0; i < d.length; i++) { a = (a * 16807) % 2147483647; const k = i / d.length, s = Math.min(0.92, dark + k * 0.35); low = low * s + ((a / 2147483647) * 2 - 1) * (1 - s); d[i] = low * (1 - k) ** 3.2; } }
    return b;
  }

  function start() {
    if (!AC || ctx) return;
    try { ctx = new AC(); } catch (e) { return; }
    master = node('Gain', {}, { gain: on ? 0.8 : 0 });
    row(master, node('DynamicsCompressor', {}, { threshold: -14, knee: 10, ratio: 6, attack: 0.004, release: 0.18 }), ctx.destination);
    brown = fillNoise(3, true);
    white = fillNoise(1.4, false);
    dry = node('Gain');
    dry.connect(master);
    small = node('Gain', {}, { gain: 0 });
    hall = node('Gain', {}, { gain: 0 });
    for (const [send, seconds, dark] of [[small, 0.42, 0.35], [hall, 1.5, 0.55]]) { dry.connect(send); row(send, node('Convolver', { buffer: answer(seconds, dark) }), master); }
    recipes = createRecipes({ hit, chance });

    // ---- what goes on all the time; each has a gain of its own that update() moves
    beds = {};
    under = node('Gain', {}, { gain: 0.55 });
    under.connect(master);
    const bed = (name, type, freq, q, buffer = brown, rate = 1) => { const s = node('BufferSource', { buffer, loop: true }, { playbackRate: rate }), f = node('BiquadFilter', { type }, { frequency: freq, Q: q }), g = node('Gain', {}, { gain: 0 }); row(s, f, g, under); s.start(); beds[name] = { gain: g.gain, freq: f.frequency }; };
    const tones = (name, list, type, freq, q = 0.7) => { const f = node('BiquadFilter', { type }, { frequency: freq, Q: q }), g = node('Gain', {}, { gain: 0 }); for (const [shape, hz, v] of list) { const o = node('Oscillator', { type: shape }, { frequency: hz }); row(o, node('Gain', {}, { gain: v }), f); o.start(); } row(f, g, under); beds[name] = { gain: g.gain, freq: f.frequency }; };
    bed('wind', 'bandpass', 380, 0.6); bed('rail', 'bandpass', 1180, 11, white, 0.9); bed('sea', 'lowpass', 230, 0.3, brown, 0.8); bed('surf', 'bandpass', 760, 0.5, white, 0.7);
    bed('air', 'lowpass', 420, 0.4, brown, 1.1); bed('vent', 'lowpass', 620, 0.5, brown, 1.3); bed('fan', 'bandpass', 900, 1.6); bed('screens', 'bandpass', 3400, 3, white);
    tones('hum', [['triangle', 49.8, 0.5], ['triangle', 100.4, 0.4], ['sine', 301, 0.05]], 'lowpass', 420);
    tones('buzz', [['sawtooth', 100, 0.5]], 'bandpass', 2300, 2.5);
    tones('dread', [['triangle', 41.2, 0.5], ['triangle', 43.1, 0.5], ['sine', 311, 0.045], ['sine', 329.5, 0.045]], 'lowpass', 700);
    // pumps: a soft push about 1.4 times a second; the diesel of the generator beats faster
    bed('pumps', 'lowpass', 260, 1.2, brown, 0.7);
    bed('diesel', 'lowpass', 340, 1.4, brown, 0.6);
    for (const [name, hz, deep] of [['pumps', 1.42, 90], ['diesel', 12.5, 190]]) { const push = node('Oscillator', { type: 'sine' }, { frequency: hz }); row(push, node('Gain', {}, { gain: deep }), beds[name].freq); push.start(); }
  }

  /** One noise or tone. to: where a tone or a filter glides; ear: { v, pan, cut }. */
  function hit({ freq = 200, dur = 0.2, gain = 0.3, type = 'lowpass', q = 0.8, tone = 0, to = 0, wave = 'sine', delay = 0, bright = false, rise = 0.02 }, ear = HERE) {
    if (!ctx || !on || gain * ear.v < 0.002) return;
    const t = ctx.currentTime + delay, g = node('Gain'), chain = [];
    let src;
    if (tone) { src = node('Oscillator', { type: wave }); src.frequency.setValueAtTime(tone, t); if (to) src.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur); chain.push(src); } else {
      src = node('BufferSource', { buffer: bright ? white : brown, loop: true });
      const f = node('BiquadFilter', { type }, { Q: q });
      f.frequency.setValueAtTime(freq, t);
      if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
      chain.push(src, f);
    }
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain * ear.v * 1.5), t + Math.min(rise, dur / 3));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    chain.push(g);
    row(...chain, ...outside(ear), dry);
    if (tone) src.start(t); else src.start(t, chance());
    src.stop(t + dur + 0.03);
  }
  /** Walls and direction. */
  function outside(ear) {
    const list = [];
    if (ear.cut && ear.cut < 12000) list.push(node('BiquadFilter', { type: 'lowpass' }, { frequency: ear.cut, Q: 0.4 }));
    if (ctx.createStereoPanner && Math.abs(ear.pan || 0) > 0.02) list.push(node('StereoPanner', {}, { pan: Math.max(-1, Math.min(1, ear.pan)) }));
    return list;
  }

  /** Somebody speaks. who: see voice.js; by: 'air', 'radio' or 'door'. The one before falls silent. */
  function speak(text, who, by = 'air', ear = HERE) {
    hush();
    if (!ctx || !on || !voices || !who) return 0;
    const said = speech(text, who), t0 = ctx.currentTime + (by === 'radio' ? 0.12 : 0.02);
    if (!said.parts.length) return 0;
    const level = node('Gain', {}, { gain: 1.7 * (who.loud || 1) * ear.v * (by === 'radio' ? 0.8 : 1) }), osc = node('Oscillator', { type: 'sawtooth' }), wobble = node('Oscillator', { type: 'sine' }, { frequency: 5.2 }), deep = node('Gain', {}, { gain: (who.pitch || 130) * 0.012 }), open = node('Gain', {}, { gain: 0 }), breath = node('BufferSource', { buffer: white, loop: true }), soft = node('Gain', {}, { gain: 0.02 + 0.22 * (who.breath || 0) }), hiss = node('Gain', {}, { gain: 0 }), sum = node('Gain');
    row(wobble, deep, osc.frequency);
    row(osc, open);
    row(breath, soft, open);
    row(breath, node('BiquadFilter', { type: 'bandpass' }, { frequency: 4300, Q: 0.9 }), hiss, sum);
    const forms = [[0.9, 7], [0.5, 9], [0.2, 9]].map(([v, q], i) => { const f = node('BiquadFilter', { type: 'bandpass' }, { frequency: said.parts[0].f[i], Q: q }); row(open, f, node('Gain', {}, { gain: v }), sum); return f.frequency; });
    said.parts.forEach((p, i) => {
      const t = t0 + p.t, end = t + p.dur, next = said.parts[i + 1];
      osc.frequency.setTargetAtTime(p.pitch, t, 0.03);
      forms.forEach((f, i) => f.setTargetAtTime(p.f[i] * (who.size || 1), t - 0.02, 0.022));
      if (p.hiss) { hiss.gain.setTargetAtTime(p.hiss, t - 0.07, 0.012); hiss.gain.setTargetAtTime(0, t - 0.005, 0.012); }
      open.gain.setTargetAtTime(p.v, t, 0.016);
      open.gain.setTargetAtTime(next && next.t - p.t - p.dur < 0.08 ? p.v * 0.12 : 0, end - 0.03, 0.02);
    });
    open.gain.setTargetAtTime(0, t0 + said.length, 0.03);
    const through = by === 'radio' ? [node('BiquadFilter', { type: 'highpass' }, { frequency: 520, Q: 0.7 }), node('BiquadFilter', { type: 'lowpass' }, { frequency: 2600, Q: 0.9 })] : by === 'door' ? [node('BiquadFilter', { type: 'lowpass' }, { frequency: 620, Q: 0.5 })] : [];
    row(sum, ...through, level, ...outside(ear), dry);
    if (by === 'radio') { hit({ freq: 2100, type: 'bandpass', q: 0.8, dur: said.length + 0.35, gain: 0.018, bright: true, rise: 0.05 }); recipes.click(HERE); recipes.click(HERE, said.length + 0.3); }
    for (const s of [osc, wobble, breath]) { s.start(t0); s.stop(t0 + said.length + 0.25); }
    talking = { level, until: t0 + said.length };
    return said.length;
  }
  function hush() { if (talking && ctx && talking.until > ctx.currentTime) talking.level.gain.setTargetAtTime(0, ctx.currentTime, 0.02); talking = null; }

  const now = { levels: {}, room: {}, danger: 0 };
  return {
    start, speak, hush,
    /** For the checks: what is going on at the moment. */
    get now() { return { ...now, state: ctx ? ctx.state : 'none', speaks: Boolean(talking && ctx && talking.until > ctx.currentTime) }; },
    resume() { if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {}); },
    pause() { if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {}); },
    /** ear: from hear.js, or nothing for what happens right here. */
    play(id, ear = HERE, more) { if (ctx && on && recipes[id]) recipes[id](ear, more); },
    get names() { return recipes ? Object.keys(recipes) : []; },
    get on() { return on; },
    set on(v) { on = v; if (!v) hush(); if (master) master.gain.setTargetAtTime(v ? 0.8 : 0, ctx.currentTime, 0.05); },
    get voices() { return voices; },
    set voices(v) { voices = v; if (!v) hush(); },
    /** Once per picture. beds: { name: loudness }; room: how a place answers { small, hall }; danger 0..1. */
    update({ levels = {}, room = {}, danger = 0 }, dt) {
      if (!ctx) return;
      heart += dt * (0.9 + danger);
      if (danger > 0.25 && heart > 1) { heart = 0; recipes.beat({ ...HERE, v: danger }); }
      if ((wait -= dt) > 0) return; // the beds move slowly: ten times a second is enough
      wait = 0.1;
      const to = (p, v, slow = 0.35) => p.setTargetAtTime(v, ctx.currentTime, slow);
      for (const name of BEDS) to(beds[name].gain, name === 'dread' ? danger * danger * 0.2 : levels[name] || 0);
      to(under.gain, talking && talking.until > ctx.currentTime ? 0.33 : 0.55, 0.12); // a voice comes before the wind
      to(small.gain, room.small || 0, 0.15);
      to(hall.gain, room.hall || 0, 0.15);
      Object.assign(now, { levels, room, danger });
    },
    close() { hush(); if (ctx && ctx.close) ctx.close().catch(() => {}); ctx = null; beds = null; },
  };
}
