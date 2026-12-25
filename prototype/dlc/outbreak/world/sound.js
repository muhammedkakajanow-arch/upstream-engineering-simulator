// Sound of the game, made with Web Audio: no files. It plays only while the game runs and ends with it.
// Every sound that matters is also written on the screen (ui/index.js, captions).
export function createSound(win = window) {
  const AC = win.AudioContext || win.webkitAudioContext;
  let ctx = null, on = true, master = null, noise = null, beds = null, heart = 0;
  function start() {
    if (!AC || ctx) return;
    try { ctx = new AC(); } catch (e) { return; }
    master = ctx.createGain();
    master.gain.value = on ? 0.8 : 0;
    master.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noise.getChannelData(0);
    let a = 1, b = 0;
    for (let i = 0; i < d.length; i++) { a = (a * 16807) % 2147483647; b = b * 0.96 + ((a / 2147483647) * 2 - 1) * 0.04; d[i] = b * 7; }
    const bed = (freq, q, type) => {
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      Object.assign(s, { buffer: noise, loop: true });
      Object.assign(f, { type });
      f.frequency.value = freq;
      f.Q.value = q;
      g.gain.value = 0;
      s.connect(f).connect(g).connect(master);
      s.start();
      return g.gain;
    };
    const hum = ctx.createGain(), low = ctx.createBiquadFilter();
    hum.gain.value = 0;
    low.type = 'lowpass';
    low.frequency.value = 160;
    low.connect(hum).connect(master);
    for (const [f, v] of [[49.4, 0.5], [50.3, 0.4], [98.8, 0.2]]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.value = f; g.gain.value = v; o.connect(g).connect(low); o.start(); }
    beds = { wind: bed(380, 0.6, 'bandpass'), sea: bed(230, 0.3, 'lowpass'), vent: bed(520, 0.5, 'lowpass'), fan: bed(900, 1.6, 'bandpass'), hum: hum.gain };
  }
  /** One noise or tone. pan -1..1. */
  function hit({ freq = 200, dur = 0.2, gain = 0.3, type = 'lowpass', q = 0.8, tone = 0, to = tone, delay = 0, pan = 0 }) {
    if (!ctx || !on) return;
    const t = ctx.currentTime + delay, g = ctx.createGain(), p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    let src;
    if (tone) { src = ctx.createOscillator(); src.type = 'sine'; src.frequency.setValueAtTime(tone, t); src.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur); src.connect(g); } else {
      src = ctx.createBufferSource();
      src.buffer = noise;
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.frequency.value = freq;
      f.Q.value = q;
      src.connect(f).connect(g);
    }
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain * 1.5), t + Math.min(0.02, dur / 4));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    if (p) { p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p).connect(master); } else g.connect(master);
    src.start(t, tone ? undefined : (delay * 7) % 1.5);
    src.stop(t + dur + 0.03);
  }
  const PLAY = {
    step: (v, pan) => hit({ freq: 420, dur: 0.09, gain: 0.32 * v, pan }),
    heavy: (v, pan, drag) => { hit({ freq: 170, dur: 0.18, gain: 1.7 * v, pan }); if (drag) hit({ freq: 1500, dur: 0.4, gain: 0.3 * v, type: 'bandpass', delay: 0.08, pan }); },
    rung: (v = 1, pan = 0) => { hit({ tone: 610 + 40 * Math.sign(pan), to: 560, dur: 0.16, gain: 0.05 * v, pan }); hit({ freq: 1500, dur: 0.05, gain: 0.4 * v, type: 'bandpass', q: 1.5, pan }); hit({ freq: 300, dur: 0.1, gain: 0.35 * v, pan }); },
    hatch: () => { hit({ freq: 1200, dur: 0.24, gain: 0.5, type: 'bandpass', q: 2 }); hit({ freq: 700, dur: 0.9, gain: 0.35, type: 'bandpass', q: 5, delay: 0.3 }); hit({ freq: 190, dur: 0.4, gain: 1.2, delay: 1.15 }); hit({ tone: 180, to: 120, dur: 0.7, gain: 0.15, delay: 1.15 }); },
    door: (v = 1, pan = 0) => { hit({ freq: 700, dur: 0.12, gain: 0.4 * v, type: 'bandpass', pan }); hit({ freq: 180, dur: 0.24, gain: 0.8 * v, delay: 0.13, pan }); },
    handle: (v = 1, pan = 0) => { for (const d of [0, 0.16, 0.42]) hit({ freq: 1900, dur: 0.06, gain: 0.5 * v, type: 'bandpass', q: 3, delay: d, pan }); },
    cough: (v = 1, pan = 0) => { for (const [d, f] of [[0, 620], [0.34, 520], [0.6, 560]]) hit({ freq: f, dur: 0.2, gain: 0.55 * v, type: 'bandpass', q: 1.4, delay: d, pan }); },
    blackout: () => { hit({ tone: 130, to: 28, dur: 1.5, gain: 0.4 }); hit({ freq: 240, dur: 0.4, gain: 1.1 }); },
    switch: () => { hit({ freq: 1400, dur: 0.05, gain: 0.6, type: 'bandpass' }); hit({ tone: 38, to: 74, dur: 1.1, gain: 0.35, delay: 0.08 }); },
    bolt: () => { hit({ freq: 1200, dur: 0.24, gain: 0.5, type: 'bandpass', q: 2 }); hit({ freq: 260, dur: 0.12, gain: 0.9, delay: 0.24 }); },
    line: () => { hit({ tone: 425, dur: 0.5, gain: 0.1 }); hit({ tone: 425, dur: 0.5, gain: 0.1, delay: 0.75 }); },
    work: () => hit({ freq: 2400, dur: 0.07, gain: 0.3, type: 'bandpass', q: 3 }),
    knock: (v = 1, pan = 0) => { for (const d of [0, 0.32, 0.64]) hit({ freq: 210, dur: 0.12, gain: 1.0 * v, delay: d, pan }); },
    chase: () => { hit({ tone: 62, to: 47, dur: 1.4, gain: 0.55 }); hit({ tone: 93.5, to: 66, dur: 1.2, gain: 0.3, delay: 0.05 }); },
    lost: () => hit({ tone: 58, to: 52, dur: 1.6, gain: 0.2 }),
    caught: () => { hit({ tone: 84, to: 24, dur: 1.7, gain: 0.5 }); hit({ freq: 300, dur: 0.9, gain: 0.6 }); },
    radio: () => { hit({ freq: 2600, dur: 0.09, gain: 0.12, type: 'bandpass', q: 2 }); hit({ tone: 1180, dur: 0.05, gain: 0.05, delay: 0.09 }); },
    take: () => hit({ tone: 520, to: 780, dur: 0.12, gain: 0.08 }),
    beat: (v) => { hit({ tone: 54, to: 40, dur: 0.16, gain: 0.5 * v }); hit({ tone: 50, to: 38, dur: 0.14, gain: 0.34 * v, delay: 0.21 }); },
  };
  return {
    start,
    resume() { if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {}); },
    pause() { if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {}); },
    play(id, v = 1, pan = 0, more) { if (ctx && on && PLAY[id]) PLAY[id](v, pan, more); },
    get on() { return on; },
    set on(v) { on = v; if (master) master.gain.setTargetAtTime(v ? 0.8 : 0, ctx.currentTime, 0.05); },
    /** Once per picture: s = { inside, height, vent, fan, power, danger 0..1 } */
    update(s, dt) {
      if (!ctx) return;
      const to = (p, v) => p.setTargetAtTime(v, ctx.currentTime, 0.35);
      to(beds.wind, s.inside ? 0.03 : 0.22);
      to(beds.sea, s.inside ? 0.02 : Math.max(0.05, 0.28 - Math.max(0, s.height + 17) * 0.012));
      to(beds.vent, s.inside && s.vent ? 0.13 : 0);
      to(beds.fan, s.inside ? s.fan * 0.32 : 0);
      to(beds.hum, s.inside ? (s.power ? 0.05 : 0) : 0.1);
      heart += dt * (0.9 + s.danger);
      if (s.danger > 0.25 && heart > 1) { heart = 0; PLAY.beat(s.danger); }
    },
    close() { if (ctx) ctx.close().catch(() => {}); ctx = null; },
  };
}
