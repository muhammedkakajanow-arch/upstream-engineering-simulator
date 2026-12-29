// Site sound (ROADMAP 1d.6), synthesised with Web Audio: diesels, mud pumps in the rhythm of the
// illustrative pump rate, wind and footsteps. No audio files. Off until the player switches it
// on. Loudness only follows the distance; it is not an acoustic model or a noise assessment.

export const SOURCES = { gens: [-29, 2, -2], pumps: [-9, 1.5, 22] };

/** 0..1 loudness at a distance in metres. */
export function loudness(d, ref = 9) {
  return Math.min(1, (ref / Math.max(ref, d)) ** 1.35);
}

export function createAmbience(win = window) {
  const AC = win.AudioContext || win.webkitAudioContext;
  let ctx = null;
  let nodes = null;
  let on = false;
  let lastStroke = 0;
  let lastStep = 0;
  function build() {
    ctx = new AC();
    const master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
    const len = ctx.sampleRate * 2;
    const noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noise.getChannelData(0);
    let b = 0;
    for (let i = 0; i < len; i++) { b = b * 0.97 + (Math.random() * 2 - 1) * 0.03; d[i] = b * 9; }
    const loop = (freq, q, type) => {
      const s = ctx.createBufferSource();
      s.buffer = noise;
      s.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.frequency.value = freq;
      f.Q.value = q;
      const g = ctx.createGain();
      g.gain.value = 0;
      s.connect(f).connect(g).connect(master);
      s.start();
      return { f, g };
    };
    const wind = loop(420, 0.6, 'bandpass');
    const surf = loop(300, 0.3, 'lowpass');
    const diesel = ctx.createGain();
    diesel.gain.value = 0;
    const low = ctx.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = 210;
    low.connect(diesel).connect(master);
    for (const [f, v] of [[37, 0.5], [55.5, 0.34], [74.3, 0.26], [111, 0.12]]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      const g = ctx.createGain();
      g.gain.value = v;
      o.connect(g).connect(low);
      o.start();
    }
    nodes = { master, wind, surf, diesel, noise };
  }
  function burst(freq, dur, gain, type = 'lowpass', wait = 0) {
    const s = ctx.createBufferSource();
    s.buffer = nodes.noise;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    const g = ctx.createGain();
    const t = ctx.currentTime + wait;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(nodes.master);
    s.start(t, Math.random());
    s.stop(t + dur + 0.02);
  }
  /** The sound of a turning rotor, silent at first; returns the node with its loudness. */
  function blades() {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), chop = ctx.createGain(), beat = ctx.createOscillator(), deep = ctx.createGain(), out = ctx.createGain();
    s.buffer = nodes.noise;
    s.loop = true;
    f.type = 'lowpass';
    f.frequency.value = 340;
    chop.gain.value = 0.5;
    beat.frequency.value = 14;
    deep.gain.value = 0.45;
    out.gain.value = 0;
    beat.connect(deep).connect(chop.gain);
    s.connect(f).connect(chop).connect(out).connect(nodes.master);
    s.start();
    beat.start();
    return out;
  }
  /** A tone that rises and falls again, through the same way out as everything else: electric motors and hydraulics. */
  function hum(freq, to, dur, gain, type = 'sawtooth', later = 0) {
    const t = ctx.currentTime + later, o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.linearRampToValueAtTime(to, t + dur * 0.8);
    f.type = 'lowpass';
    f.frequency.value = 900;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + Math.min(0.25, dur * 0.3));
    g.gain.setValueAtTime(gain, t + dur * 0.75);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f).connect(g).connect(nodes.master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }
  return {
    available: () => Boolean(AC),
    get enabled() { return on; },
    setEnabled(v) {
      if (!AC) return false;
      on = Boolean(v);
      if (on && !ctx) build();
      if (ctx) {
        if (on) ctx.resume();
        nodes.master.gain.setTargetAtTime(on ? 0.5 : 0, ctx.currentTime, 0.25);
        if (!on) setTimeout(() => { if (!on && ctx) ctx.suspend(); }, 900);
      }
      return on;
    },
    /** A short horn of a vehicle that waits, so many metres away. */
    horn(metres) {
      if (!on || !ctx) return;
      const t = ctx.currentTime, g = ctx.createGain(), v = 0.16 * loudness(metres, 12);
      g.gain.setValueAtTime(0.0001, t);
      for (const [a, b] of [[0, 0.16], [0.28, 0.62]]) { g.gain.setTargetAtTime(v, t + a, 0.012); g.gain.setTargetAtTime(0.0001, t + b, 0.03); }
      g.connect(nodes.master);
      for (const f of [392, 494]) { const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f; o.connect(g); o.start(t); o.stop(t + 0.9); }
    },
    /** What a hand does: 'wheel' | 'lever' | 'flap' | 'button' | 'radio' | 'rung' | 'latch' | 'shut', and 'clunk' for a part that does not give way; near: 0..1 for something farther off. */
    hand(what, near = 1) {
      if (!on || !ctx) return;
      const later = (s, freq, dur, gain, type = 'lowpass') => burst(freq, dur, gain, type, s);
      if (what === 'button') { burst(2600, 0.035, 0.22, 'bandpass'); later(0.09, 1900, 0.03, 0.12, 'bandpass'); }
      else if (what === 'clunk') { burst(260, 0.12, 0.5); burst(1300, 0.05, 0.12, 'bandpass'); }
      else if (what === 'radio') { burst(2100, 0.05, 0.16, 'bandpass'); later(0.07, 1700, 0.28, 0.05, 'bandpass'); later(1.5, 1900, 0.16, 0.07, 'bandpass'); } // the key of a radio: a click, a little hiss, and off
      else if (what === 'latch') { burst(1500, 0.05, 0.2, 'bandpass'); later(0.08, 700, 0.09, 0.22, 'bandpass'); }
      else if (what === 'shut') { burst(210, 0.2, 0.55 * near); burst(950, 0.09, 0.2 * near, 'bandpass'); later(0.05, 1700, 0.04, 0.12 * near, 'bandpass'); }
      else if (what === 'rung') { burst(1750, 0.05, 0.13, 'bandpass'); burst(420, 0.09, 0.16); }
      else if (what === 'flap') { burst(1500, 0.06, 0.14, 'bandpass'); later(0.55, 620, 0.1, 0.3, 'bandpass'); }
      else if (what === 'lever') { burst(900, 0.07, 0.14, 'bandpass'); later(0.35, 700, 0.22, 0.07, 'bandpass'); later(1.4, 420, 0.1, 0.3); }
      else for (let i = 0; i < 9; i++) later(0.05 + i * 0.165, 1500 + 260 * Math.sin(i * 2.1), 0.12, 0.05 + 0.02 * (i % 2), 'bandpass');
    },
    /** What a machine answers (src/audio/machineSounds.js): 'air' | 'latch' | 'seat' | 'strike' | 'slips' | 'motor' | 'rollers' | 'pull' | 'windUp' | 'windDown' | 'wash' | 'pour' | 'siren' | 'buzzer'; near: 0..1. */
    machine(what, near = 1) {
      if (!on || !ctx) return;
      const n = near;
      if (what === 'air') { burst(3400, 0.45, 0.13 * n, 'highpass'); burst(1200, 0.05, 0.1 * n, 'bandpass'); }
      else if (what === 'latch') { burst(700, 0.12, 0.42 * n, 'bandpass'); burst(2300, 0.05, 0.2 * n, 'bandpass', 0.07); }
      else if (what === 'seat') { burst(180, 0.3, 0.5 * n); burst(1250, 0.22, 0.18 * n, 'bandpass'); }
      else if (what === 'strike') { burst(140, 0.5, 0.9 * n); burst(980, 0.6, 0.45 * n, 'bandpass'); burst(2700, 0.25, 0.3 * n, 'bandpass'); }
      else if (what === 'slips') for (const [at, v] of [[0, 0.3], [0.13, 0.24], [0.21, 0.4]]) { burst(820, 0.16, v * n, 'bandpass', at); burst(230, 0.2, v * n, 'lowpass', at); }
      else if (what === 'motor') hum(70, 128, 1.6, 0.11 * n);
      else if (what === 'rollers') { hum(150, 210, 2.6, 0.08 * n); for (let i = 0; i < 12; i++) burst(1500, 0.05, 0.1 * n, 'bandpass', 0.2 + i * 0.2); }
      else if (what === 'windUp') hum(48, 330, 5.5, 0.08 * n); // a drum that gets faster and faster
      else if (what === 'windDown') hum(330, 40, 6.5, 0.07 * n);
      else if (what === 'pour') for (let i = 0; i < 9; i++) burst(620 + 160 * Math.sin(i * 2.3), 0.3, 0.09 * n, 'bandpass', 1.6 + i * 0.2); // the sack gets to the opening first
      else if (what === 'wash') for (let i = 0; i < 7; i++) burst(1700 + 500 * Math.sin(i * 1.7), 0.35, 0.12 * n, 'bandpass', i * 0.16);
      else if (what === 'siren') for (let i = 0; i < 4; i++) { hum(420, 780, 0.55, 0.05 * n, 'sawtooth', i * 1.1); hum(780, 420, 0.55, 0.05 * n, 'sawtooth', i * 1.1 + 0.55); }
      else if (what === 'buzzer') for (let i = 0; i < 3; i++) { burst(1900, 0.13, 0.3 * n, 'bandpass', i * 0.3); burst(950, 0.13, 0.2 * n, 'bandpass', i * 0.3); }
      else if (what === 'pull') { hum(96, 58, 2.2, 0.15 * n); burst(520, 0.4, 0.2 * n, 'bandpass', 1.9); }
    },
    /** s: { pos: [x, y, z], strokes, stride, walking, underground (or under water), sea: height of the sea or null, machines: { gens, pumps }, where the diesels and mud pumps stand (null: none), quiet: 0..1, how much a shut door keeps out } */
    update(s) {
      if (!on || !ctx) return;
      const t = ctx.currentTime;
      const dist = (p) => Math.hypot(s.pos[0] - p[0], s.pos[1] - p[1], s.pos[2] - p[2]);
      const shut = s.quiet || 0, k = (s.underground ? 0.12 : 1) * (1 - 0.68 * shut), air = k * (1 - 0.6 * shut);
      nodes.diesel.gain.setTargetAtTime(0.36 * loudness(dist((s.machines || SOURCES).gens), 11) * k, t, 0.3);
      nodes.wind.g.gain.setTargetAtTime((0.05 + Math.min(0.12, s.pos[1] * 0.0022)) * (1 + 0.4 * Math.sin(t * 0.37)) * air, t, 0.5);
      nodes.wind.f.frequency.setTargetAtTime(380 + 140 * Math.sin(t * 0.23), t, 0.5);
      // waves: two slow swells against each other; quieter from high up, dull under water
      const sea = s.sea === null || s.sea === undefined ? 0 : 0.3 * loudness(Math.max(0, s.pos[1] - s.sea), 14) * (0.62 + 0.24 * Math.sin(t * 0.55) + 0.14 * Math.sin(t * 0.83 + 1));
      nodes.surf.g.gain.setTargetAtTime(sea * (s.underground ? 0.45 : 1) * (1 - 0.85 * shut), t, 0.4);
      nodes.surf.f.frequency.setTargetAtTime(s.underground ? 130 : 520, t, 0.4);
      // a helicopter: a rush that beats with the blades
      if (s.rotor && !nodes.rotor) nodes.rotor = blades();
      if (nodes.rotor) nodes.rotor.gain.setTargetAtTime(s.rotor ? 0.5 * loudness(dist(s.rotor), 16) * air : 0, t, 0.35);
      const beat = Math.floor((s.strokes || 0) * 3); // three pistons
      if (beat !== lastStroke) { lastStroke = beat; const at = (s.machines || SOURCES).pumps; if (at) burst(150, 0.16, 0.5 * loudness(dist(at), 9) * k); }
      const step = Math.floor((s.stride || 0) / 0.78);
      if (s.walking && step !== lastStep) { lastStep = step; burst(900, 0.09, 0.1, 'bandpass'); }
    },
  };
}
