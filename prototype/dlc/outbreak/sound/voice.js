// Voices without words (pure logic). A text becomes a row of syllables with the resonances of its vowels, so that somebody can be
// heard to speak with a voice of their own; what is said stands on the screen. No file, no service, no internet.
//   who: { pitch Hz, span: how much the melody moves, pace: syllables a second, breath 0..1, rough 0..1 }
const VOWEL = {
  a: [760, 1240, 2500], e: [520, 1800, 2500], i: [310, 2150, 2900], o: [500, 880, 2500], u: [340, 800, 2300], y: [340, 1650, 2400],
  а: [740, 1200, 2500], я: [700, 1450, 2500], о: [500, 860, 2450], ё: [480, 1150, 2400], у: [330, 740, 2300], ю: [330, 1150, 2300], э: [540, 1750, 2500], е: [470, 1880, 2600], и: [300, 2200, 2950], ы: [330, 1600, 2400],
};
const HISS = /[sxzcfhсзцшщжчхф]/, STOP = /[ptkbdgqпткбдг]/;

/** Returns { length, parts: [{ t, dur, pitch, f: [f1, f2, f3], v, hiss }] }; at most `most` syllables, the rest fades. */
export function speech(text, who, most = 24) {
  const { pitch = 130, span = 0.16, pace = 5 } = who, parts = [], beat = 1 / pace, letters = text.toLowerCase().replace(/[“”«»"]/g, '');
  let t = 0.03, before = '', n = 0, inside = false, phrase = 0;
  for (let i = 0; i < letters.length && parts.length < most; i++) {
    const c = letters[i], f = VOWEL[c];
    if (f) {
      if (inside) continue; // two vowels side by side are one syllable
      const k = ((n * 37) % 11) / 11 - 0.5, fall = 1 - Math.min(0.12, phrase * 0.012), long = 0.85 + 0.35 * (((n * 53) % 7) / 7);
      const gap = STOP.test(before) ? 0.035 : 0.01;
      parts.push({ t: t + gap, dur: beat * long - gap, pitch: pitch * fall * (1 + span * k * (phrase % 3 === 0 ? 1.5 : 1)), f, v: phrase === 0 ? 1 : 0.8 + 0.2 * k, hiss: HISS.test(before) ? 0.05 : 0 });
      t += beat * long;
      n += 1;
      phrase += 1;
      inside = true;
      before = '';
    } else {
      inside = false;
      if (/[.!?…:\n]/.test(c)) {
        if (!phrase) continue;
        if (c === '?') parts[parts.length - 1].pitch *= 1 + span * 1.6;
        else if (c !== ':') parts[parts.length - 1].pitch *= 1 - span * 0.8;
        t += 0.3;
        phrase = 0;
      } else if (c === ',') t += 0.13; else if (c !== ' ') before += c;
    }
  }
  const last = parts[parts.length - 1];
  for (const p of parts) p.pitch = Math.min(1.5, Math.max(0.68, p.pitch / pitch)) * pitch;
  return { length: last ? last.t + last.dur + 0.05 : 0, parts };
}
