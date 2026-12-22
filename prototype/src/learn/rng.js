// Small helpers for games and quizzes. An rng is any function that returns a number in [0, 1),
// so the app passes Math.random and the tests pass a seeded generator.

/** Seeded generator (mulberry32): the same seed always gives the same sequence. */
export function seededRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Shuffled copy (Fisher–Yates). */
export function shuffle(list, rng = Math.random) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(rng() * (i + 1)));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Shuffled copy that is never in the original order (for ordering exercises). */
export function shuffleApart(list, rng = Math.random) {
  const out = shuffle(list, rng);
  if (list.length > 1 && out.every((v, i) => v === list[i])) out.push(out.shift());
  return out;
}
