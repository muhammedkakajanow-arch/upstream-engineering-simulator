// The single sounds: which noises and tones they are made of. Each takes ear = { v, pan, cut } from hear.js.
// hit(): one noise or tone (sound/index.js); chance(): a row of numbers that is the same in every game.
export function createRecipes({ hit, chance }) {
  const some = (a, b) => a + (b - a) * chance();
  /** Steel that rings: a few tones that do not belong together. */
  const ring = (ear, base, gain, dur, delay = 0) => { for (const [k, v] of [[1, 1], [1.51, 0.6], [2.37, 0.45], [3.19, 0.25]]) hit({ tone: base * k, dur: dur / Math.sqrt(k), gain: gain * v, delay, rise: 0.003 }, ear); };
  const STEP = {
    plate: (e, v, d) => { hit({ freq: 330, dur: 0.1, gain: 0.5 * v, delay: d }, e); hit({ freq: 1500, type: 'bandpass', q: 1.2, dur: 0.035, gain: 0.22 * v, delay: d, bright: true }, e); ring(e, some(265, 300), 0.022 * v, 0.16, d); },
    grate: (e, v, d) => { hit({ freq: 420, dur: 0.07, gain: 0.32 * v, delay: d }, e); hit({ freq: 2500, type: 'bandpass', q: 2.2, dur: 0.05, gain: 0.26 * v, delay: d, bright: true }, e); ring(e, some(690, 790), 0.028 * v, 0.24, d + 0.004); },
    vinyl: (e, v, d) => { hit({ freq: 480, dur: 0.08, gain: 0.42 * v, delay: d }, e); hit({ freq: 1200, type: 'bandpass', dur: 0.03, gain: 0.1 * v, delay: d, bright: true }, e); },
    tile: (e, v, d) => { hit({ freq: 520, dur: 0.06, gain: 0.36 * v, delay: d }, e); hit({ freq: 2100, type: 'bandpass', q: 1.8, dur: 0.028, gain: 0.3 * v, delay: d, bright: true }, e); },
    concrete: (e, v, d) => { hit({ freq: 400, dur: 0.08, gain: 0.44 * v, delay: d }, e); hit({ freq: 1700, type: 'highpass', dur: 0.06, gain: 0.05 * v, delay: d, bright: true }, e); },
    wet: (e, v, d) => { hit({ freq: 360, dur: 0.08, gain: 0.3 * v, delay: d }, e); hit({ freq: 1500, to: 3400, type: 'bandpass', q: 0.7, dur: 0.17, gain: 0.2 * v, delay: d + 0.015, bright: true, rise: 0.03 }, e); },
  };
  const click = (e, delay = 0) => { hit({ freq: 2600, dur: 0.06, gain: 0.1, type: 'bandpass', q: 2, delay, bright: true }, e); hit({ tone: 1180, dur: 0.04, gain: 0.03, delay: delay + 0.05 }, e); };
  return {
    click,
    /** more: { floor, foot: -1 left or 1 right }: heel, then toe. */
    step: (e, { floor = 'plate', foot = 1 } = {}) => { const s = STEP[floor] || STEP.plate, side = { ...e, pan: (e.pan || 0) + foot * 0.07 }, k = some(0.86, 1.1); s(side, 0.95 * k, 0); s(side, 0.5 * k, some(0.06, 0.085)); },
    /** The one who drags a foot. */
    heavy: (e, { drag = false, floor = 'vinyl' } = {}) => { hit({ freq: 240, dur: 0.18, gain: 1.4 }, e); hit({ freq: 620, type: 'bandpass', dur: 0.09, gain: 0.55 }, e); (STEP[floor] || STEP.vinyl)(e, 0.7, 0.02); if (drag) { hit({ freq: 1500, to: 900, dur: 0.46, gain: 0.34, type: 'bandpass', delay: 0.1, rise: 0.12, bright: true }, e); hit({ freq: 520, dur: 0.4, gain: 0.3, delay: 0.12, rise: 0.12 }, e); } },
    rung: (e) => { ring(e, some(560, 620), 0.05, 0.22); hit({ freq: 1500, dur: 0.05, gain: 0.4, type: 'bandpass', q: 1.5 }, e); hit({ freq: 340, dur: 0.1, gain: 0.35 }, e); },
    hatch: (e) => { hit({ freq: 1200, dur: 0.24, gain: 0.5, type: 'bandpass', q: 2 }, e); hit({ freq: 700, dur: 0.9, gain: 0.35, type: 'bandpass', q: 5, delay: 0.3 }, e); hit({ freq: 320, dur: 0.4, gain: 1.2, delay: 1.15 }, e); ring(e, 214, 0.12, 1.5, 1.16); },
    /** more: true when it opens. The leaf is steel in a frame with a seal. */
    door: (e, opens = true) => { hit({ freq: 1300, dur: 0.05, gain: 0.4, type: 'bandpass', q: 2 }, e); if (opens) { hit({ freq: 640, to: 880, dur: 0.42, gain: 0.12, type: 'bandpass', q: 9, delay: 0.09, rise: 0.12 }, e); hit({ freq: 520, dur: 0.16, gain: 0.35, delay: 0.1 }, e); } else { hit({ freq: 380, dur: 0.2, gain: 0.95, delay: 0.16 }, e); hit({ freq: 1500, dur: 0.05, gain: 0.45, type: 'bandpass', q: 2.4, delay: 0.19 }, e); ring(e, 176, 0.05, 0.5, 0.17); } },
    handle: (e) => { for (const d of [0, 0.16, 0.42]) { hit({ freq: 1900, dur: 0.06, gain: 0.5, type: 'bandpass', q: 3, delay: d }, e); hit({ freq: 600, dur: 0.07, gain: 0.35, delay: d + 0.03 }, e); } },
    cough: (e) => { for (const [d, f] of [[0, 620], [0.34, 520], [0.6, 560]]) { hit({ freq: f, dur: 0.2, gain: 0.55, type: 'bandpass', q: 1.4, delay: d }, e); hit({ freq: 1900, dur: 0.12, gain: 0.1, type: 'bandpass', delay: d, bright: true }, e); } },
    blackout: (e) => { hit({ tone: 330, to: 40, dur: 1.5, gain: 0.3, wave: 'triangle' }, e); hit({ freq: 420, dur: 0.4, gain: 1.1 }, e); for (const d of [0.2, 0.55, 1.2]) hit({ freq: 2200, dur: 0.03, gain: 0.3, type: 'bandpass', q: 3, delay: d }, e); hit({ freq: 700, to: 90, dur: 2.6, gain: 0.4, delay: 0.1 }, e); },
    switch: (e) => { hit({ freq: 1400, dur: 0.05, gain: 0.6, type: 'bandpass' }, e); hit({ freq: 420, dur: 0.12, gain: 0.8, delay: 0.02 }, e); hit({ tone: 90, to: 300, dur: 1.2, gain: 0.12, delay: 0.1, wave: 'triangle', rise: 0.4 }, e); },
    bolt: (e) => { hit({ freq: 1200, dur: 0.24, gain: 0.5, type: 'bandpass', q: 2 }, e); hit({ freq: 420, dur: 0.12, gain: 0.9, delay: 0.24 }, e); ring(e, 240, 0.06, 0.5, 0.25); },
    line: (e) => { hit({ tone: 425, dur: 0.5, gain: 0.1 }, e); hit({ tone: 425, dur: 0.5, gain: 0.1, delay: 0.75 }, e); },
    work: (e) => { hit({ freq: 2400, dur: 0.07, gain: 0.5, type: 'bandpass', q: 3, bright: true }, e); hit({ freq: 900, dur: 0.05, gain: 0.5, type: 'bandpass', q: 3, delay: 0.12 }, e); },
    knock: (e) => { for (const d of [0, 0.32, 0.64, 1.6, 1.92, 2.24]) { hit({ freq: 320, dur: 0.12, gain: 0.9, delay: d }, e); hit({ freq: 780, dur: 0.05, gain: 0.4, type: 'bandpass', delay: d }, e); } },
    chase: (e) => { hit({ tone: 124, to: 94, dur: 1.4, gain: 0.3, wave: 'triangle' }, e); hit({ tone: 187, to: 132, dur: 1.2, gain: 0.2, delay: 0.05, wave: 'triangle' }, e); hit({ freq: 1400, to: 500, dur: 0.9, gain: 0.35, type: 'bandpass', q: 2, rise: 0.2 }, e); },
    lost: (e) => { hit({ tone: 196, to: 174, dur: 1.4, gain: 0.08, wave: 'triangle', rise: 0.3 }, e); hit({ tone: 392, to: 348, dur: 1.4, gain: 0.05, wave: 'triangle', rise: 0.3 }, e); },
    listen: (e) => { hit({ freq: 900, dur: 0.7, gain: 0.5, type: 'bandpass', q: 1.2, rise: 0.3, bright: true }, e); hit({ freq: 620, dur: 0.6, gain: 0.4, type: 'bandpass', q: 1.2, delay: 0.95, rise: 0.25, bright: true }, e); },
    caught: (e) => { hit({ tone: 168, to: 40, dur: 1.7, gain: 0.35, wave: 'triangle' }, e); hit({ freq: 420, dur: 0.9, gain: 0.6 }, e); hit({ freq: 1700, to: 300, dur: 0.6, gain: 0.3, type: 'bandpass' }, e); },
    take: (e) => { hit({ freq: 1500, dur: 0.05, gain: 0.25, type: 'bandpass' }, e); hit({ tone: 520, to: 780, dur: 0.12, gain: 0.06, delay: 0.03 }, e); },
    paper: (e) => { for (const d of [0, 0.09, 0.2]) hit({ freq: some(2600, 3900), dur: 0.09, gain: 0.2, type: 'bandpass', delay: d, bright: true, rise: 0.03 }, e); },
    cloth: (e) => { hit({ freq: 1100, dur: 0.28, gain: 0.16, type: 'bandpass', rise: 0.1, bright: true }, e); hit({ freq: 420, dur: 0.12, gain: 0.3, delay: 0.16 }, e); },
    torch: (e) => { hit({ freq: 2300, dur: 0.03, gain: 0.35, type: 'bandpass', q: 3, bright: true }, e); hit({ freq: 1500, dur: 0.03, gain: 0.3, type: 'bandpass', q: 3, bright: true, delay: 0.05 }, e); },
    /** The heart: the lower tone for headphones, the upper one for a phone. */
    beat: (e) => { for (const [d, k] of [[0, 1], [0.21, 0.7]]) { hit({ tone: 58, to: 42, dur: 0.16, gain: 0.45 * k, delay: d }, e); hit({ freq: 430, type: 'bandpass', q: 1.2, dur: 0.09, gain: 0.8 * k, delay: d }, e); } },
    alarm: (e) => { hit({ tone: 640, dur: 0.42, gain: 0.07, wave: 'square', rise: 0.01 }, e); hit({ tone: 480, dur: 0.42, gain: 0.07, wave: 'square', delay: 0.45, rise: 0.01 }, e); },
    rummage: (e) => { for (const d of [0, 0.21, 0.36]) hit({ freq: some(700, 1500), dur: some(0.1, 0.2), gain: 0.2, type: 'bandpass', delay: d, bright: true, rise: 0.04 }, e); hit({ freq: 380, dur: 0.08, gain: 0.3, delay: some(0.3, 0.6) }, e); },
    /** The old bell of a wall telephone. */
    ring: (e) => { for (let i = 0; i < 14; i++) { hit({ tone: 1180, dur: 0.09, gain: 0.06, delay: i * 0.055 }, e); hit({ tone: 1490, dur: 0.09, gain: 0.045, delay: i * 0.055 + 0.025 }, e); } },
    push: (e) => { hit({ freq: 260, dur: 0.22, gain: 1.5 }, e); hit({ freq: 900, dur: 0.08, gain: 0.4, type: 'bandpass' }, e); hit({ freq: 340, to: 460, dur: 0.5, gain: 0.3, type: 'bandpass', q: 12, delay: 0.08, rise: 0.1 }, e); },
    wedge: (e) => { hit({ freq: 700, dur: 0.14, gain: 0.5, type: 'bandpass', q: 1.5 }, e); hit({ freq: 420, dur: 0.07, gain: 0.7, delay: 0.16 }, e); hit({ freq: 420, dur: 0.07, gain: 0.8, delay: 0.36 }, e); },
    slip: (e) => { hit({ freq: 900, to: 400, dur: 0.3, gain: 0.7, type: 'bandpass' }, e); hit({ freq: 300, dur: 0.3, gain: 1.4, delay: 0.22 }, e); },
    static: (e) => { hit({ freq: 3200, dur: 0.9, gain: 0.3, type: 'bandpass', q: 0.6, bright: true, rise: 0.02 }, e); hit({ tone: 100, dur: 0.8, gain: 0.06, wave: 'square' }, e); },
    sob: (e) => { for (const [d, f] of [[0, 430], [0.3, 470], [0.52, 440], [1.1, 390]]) { hit({ tone: f, to: f * 0.82, dur: 0.2, gain: 0.05, wave: 'triangle', delay: d, rise: 0.05 }, e); hit({ freq: 1300, dur: 0.16, gain: 0.2, type: 'bandpass', q: 1.2, delay: d + 0.12, rise: 0.05, bright: true }, e); } },
    // ---- Survival
    /** Air under pressure runs from one bottle into another. */
    hiss: (e) => { hit({ freq: 1500, dur: 0.05, gain: 0.5, type: 'bandpass', q: 2 }, e); hit({ freq: 2100, to: 3400, type: 'bandpass', q: 0.6, dur: 2.6, gain: 0.5, delay: 0.1, rise: 0.3, bright: true }, e); hit({ tone: 190, to: 320, dur: 2.4, gain: 0.05, delay: 0.2, rise: 0.4 }, e); },
    /** The big diesel: it turns over, slowly, then faster, and catches. */
    engine: (e) => {
      hit({ freq: 1700, dur: 0.7, gain: 0.5, type: 'bandpass', q: 0.7, bright: true }, e);
      let d = 0.15; for (let i = 0; i < 9; i++) { hit({ freq: 210 + i * 8, dur: 0.17, gain: 1.3, delay: d }, e); hit({ tone: 62 + i * 2, dur: 0.15, gain: 0.35, wave: 'triangle', delay: d }, e); d += 0.36 - i * 0.026; }
      hit({ freq: 340, dur: 2.4, gain: 1.6, delay: d, rise: 0.1 }, e); hit({ tone: 58, to: 88, dur: 2.6, gain: 0.4, wave: 'sawtooth', delay: d, rise: 0.15 }, e);
    },
    /** A red bottle: the lever, then powder under pressure that runs dry. */
    spray: (e) => { hit({ freq: 1500, dur: 0.05, gain: 0.5, type: 'bandpass', q: 2 }, e); hit({ freq: 2600, to: 1500, type: 'bandpass', q: 0.5, dur: 1.5, gain: 0.75, delay: 0.05, rise: 0.04, bright: true }, e); hit({ freq: 620, dur: 1.2, gain: 0.5, delay: 0.05, rise: 0.05 }, e); },
    /** Four tones of a song that nobody finishes. */
    hum: (e) => { for (const [d, f, l] of [[0, 294, 0.5], [0.55, 349, 0.45], [1.05, 330, 0.45], [1.55, 262, 0.95]]) { hit({ tone: f, dur: l, gain: 0.07, wave: 'triangle', delay: d, rise: 0.12 }, e); hit({ tone: f * 2.01, dur: l, gain: 0.02, delay: d, rise: 0.14 }, e); } },
    /** A lock that gives way. */
    broken: (e) => { hit({ freq: 300, dur: 0.3, gain: 1.6 }, e); hit({ freq: 1900, dur: 0.12, gain: 0.8, type: 'bandpass', q: 1.4, delay: 0.03 }, e); ring(e, 205, 0.12, 0.9, 0.05); hit({ freq: 420, dur: 0.35, gain: 1.1, delay: 0.32 }, e); },
    /** Out of breath. */
    pant: (e) => { for (let i = 0; i < 4; i++) { hit({ freq: 1500, dur: 0.24, gain: 0.3, type: 'bandpass', q: 0.9, delay: i * 0.62, rise: 0.1, bright: true }, e); hit({ freq: 900, dur: 0.28, gain: 0.34, type: 'bandpass', q: 0.9, delay: i * 0.62 + 0.29, rise: 0.08 }, e); } },
    /** A hand that one tears off. */
    hurt: (e) => { hit({ freq: 340, dur: 0.24, gain: 1.4 }, e); hit({ freq: 1500, to: 600, dur: 0.34, gain: 0.5, type: 'bandpass', delay: 0.06, bright: true }, e); hit({ tone: 146, to: 80, dur: 0.6, gain: 0.25, wave: 'triangle' }, e); },
    /** The horn of the boat, heard through steel or over the water. */
    horn: (e) => { for (const [f, g] of [[185, 0.16], [233, 0.12], [370, 0.05]]) hit({ tone: f, dur: 2.4, gain: g, wave: 'triangle', rise: 0.12 }, e); hit({ freq: 700, dur: 2.2, gain: 0.12, type: 'bandpass', q: 1, rise: 0.2 }, e); },
    // ---- far away
    clank: (e) => { hit({ freq: 700, dur: 0.12, gain: 0.5, type: 'bandpass' }, e); ring(e, some(190, 330), 0.09, 1.6); },
    thud: (e) => { hit({ freq: 300, dur: 0.5, gain: 1.2 }, e); ring(e, some(110, 150), 0.09, 1.3, 0.02); },
    creak: (e) => { const f = some(260, 420); hit({ freq: f, to: f * some(1.15, 1.5), dur: some(0.9, 1.6), gain: 0.4, type: 'bandpass', q: 14, rise: 0.35 }, e); },
    pipe: (e) => { const n = 2 + Math.floor(chance() * 3); for (let i = 0; i < n; i++) ring(e, 410, 0.045 * (1 - i * 0.2), 0.5, i * 0.27); },
    drip: (e) => { hit({ tone: 1250, to: 1900, dur: 0.06, gain: 0.07 }, e); hit({ tone: 1100, to: 1700, dur: 0.05, gain: 0.04, delay: some(0.4, 0.9) }, e); },
    gust: (e) => { hit({ freq: 420, to: 760, dur: 3.2, gain: 0.5, type: 'bandpass', q: 1, rise: 1.2 }, e); },
  };
}
