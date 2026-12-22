// Search over the equipment catalogue («Поиск»). Pure logic, works offline: no DOM, no index file.
// Handles case, ё/е, Russian word endings, unfinished words and small typing or speech errors.
import { HOTSPOTS } from './equipmentCatalogue.js';

/** Lowercase, ё → е, everything except letters and digits becomes one space. */
export function normalizeText(text) {
  return String(text ?? '').toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9]+/g, ' ').trim();
}

export const tokenize = (text) => normalizeText(text).split(' ').filter(Boolean);

// Longest first, so that "ями" wins over "и". Not a full stemmer: it only has to bring the
// case forms of the words in this catalogue together.
const ENDINGS = ['иями', 'ями', 'ами', 'ией', 'ого', 'его', 'ому', 'ему', 'ыми', 'ими', 'иях', 'иям', 'ьев', 'ая', 'яя', 'ое', 'ее', 'ые', 'ие',
  'ый', 'ий', 'ой', 'ей', 'ую', 'юю', 'ом', 'ем', 'ам', 'ям', 'ах', 'ях', 'ов', 'ев', 'ых', 'их', 'ым', 'им', 'ия', 'ии', 'ию', 'ью',
  'а', 'я', 'о', 'е', 'ы', 'и', 'у', 'ю', 'ь', 'й'];

/** Word without its ending; at least three letters stay. */
export function stem(word) {
  if (!/[а-я]/.test(word)) return word.length > 3 ? word.replace(/s$/, '') : word;
  for (const e of ENDINGS) if (word.length - e.length >= 3 && word.endsWith(e)) return word.slice(0, -e.length);
  return word;
}

/** Edit distance with neighbour swaps, cut off above `max` (returns max + 1). */
export function editDistance(a, b, max = 2) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev2 = [];
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], prev2[j - 2] + 1);
    }
    prev2 = prev;
    prev = row;
  }
  return Math.min(prev[b.length], max + 1);
}

/** How well one query word fits one catalogue word: 0 (no) … 1 (the same word). */
export function wordScore(q, w) {
  if (q === w) return 1;
  const qs = stem(q);
  const ws = stem(w);
  if (qs === ws) return 0.95;
  if (q.length >= 3 && w.startsWith(q)) return 0.6 + 0.3 * (q.length / w.length);
  if (qs.length >= 4 && ws.startsWith(qs)) return 0.6 + 0.2 * (qs.length / ws.length);
  // one error in a word of five letters or more, two in a word of nine or more
  const len = Math.min(qs.length, ws.length);
  const allowed = len >= 8 ? 2 : len >= 4 && Math.max(q.length, w.length) >= 5 ? 1 : 0;
  if (allowed && qs[0] === ws[0]) {
    const d = Math.min(editDistance(q, w, allowed), editDistance(qs, ws, allowed));
    if (d <= allowed) return 0.62 - 0.12 * (d - 1);
  }
  return 0;
}

// words that say what to do, not what to look for
const STOP_WORDS = new Set(['где', 'куда', 'как', 'что', 'это', 'эта', 'этот', 'эти', 'мне', 'мой', 'тут', 'там', 'здесь', 'есть', 'находится', 'стоит',
  'покажи', 'покажите', 'найди', 'найдите', 'найти', 'ищу', 'открой', 'пожалуйста', 'какой', 'какая', 'такое', 'такой', 'такая', 'для', 'про', 'об',
  'о', 'в', 'на', 'и', 'с', 'к', 'у', 'из', 'от', 'по', 'под', 'при', 'за', 'the', 'a', 'an', 'of', 'where', 'is', 'show', 'me', 'find',
  // everyday words one letter away from a catalogue word (порода, мешки): not typing errors
  'погода', 'погоду', 'погоды', 'погоде', 'метка', 'метки', 'метку', 'меток']);

/** Query words that carry meaning. */
export function queryTokens(query) {
  return tokenize(query).filter((t) => !STOP_WORDS.has(t));
}

const WEIGHT = { title: 1, label: 1, synonym: 0.97, part: 0.55 };

/** Catalogue prepared once: phrases of each item as word lists with a weight. */
function buildIndex(list) {
  return list.map((item, order) => ({
    item,
    order,
    phrases: [
      [WEIGHT.title, item.title], [WEIGHT.label, item.label], ...(item.say ? [[WEIGHT.title, item.say]] : []),
      ...item.synonyms.map((s) => [WEIGHT.synonym, s]),
      ...item.parts.map((p) => [WEIGHT.part, p.name]),
    ].map(([weight, text]) => ({ weight, words: tokenize(text) })),
  }));
}
const INDEX = buildIndex(HOTSPOTS);
const VOCABULARY = [...new Set(INDEX.flatMap((e) => e.phrases.flatMap((p) => p.words)))];

function scoreItem(entry, tokens) {
  let best = 0;
  const bestPerToken = tokens.map(() => 0);
  for (const { weight, words } of entry.phrases) {
    let sum = 0;
    let used = 0;
    tokens.forEach((t, i) => {
      let s = 0;
      for (const w of words) s = Math.max(s, wordScore(t, w));
      if (s > 0) used += 1;
      sum += s;
      bestPerToken[i] = Math.max(bestPerToken[i], s * weight);
    });
    if (!used) continue;
    // a phrase that the query covers completely beats a longer phrase that only contains it
    const covered = Math.min(1, used / words.length);
    best = Math.max(best, weight * (sum / tokens.length) * (0.75 + 0.25 * covered));
  }
  // words of the query may come from different phrases ("насос первый")
  const spread = (bestPerToken.reduce((a, b) => a + b, 0) / tokens.length) * 0.8;
  // every query word should be found somewhere: missing words cost a lot
  const missing = bestPerToken.filter((s) => s === 0).length / tokens.length;
  return Math.max(best, spread) * (1 - 0.6 * missing);
}

/**
 * Ranked search. Returns [{ id, item, score }], best first; score 0..1.
 * Equal scores keep the catalogue order of importance (priority, then position).
 */
export function searchCatalogue(query, limit = 8, minScore = 0.35) {
  const asked = queryTokens(query);
  // words that no item knows ("где ХРАНЯТ трубы") only lower the score a little
  const tokens = asked.filter((t) => VOCABULARY.some((w) => wordScore(t, w) > 0));
  if (!tokens.length) return [];
  const known = 0.7 + 0.3 * (tokens.length / asked.length);
  const found = INDEX.map((e) => ({ id: e.item.id, item: e.item, score: scoreItem(e, tokens) * known, order: e.order }))
    .filter((r) => r.score >= minScore)
    .sort((a, b) => b.score - a.score || a.item.priority - b.item.priority || a.order - b.order);
  // drop the weak tail when there is a clear winner
  const top = found.length ? found[0].score : 0;
  return found.filter((r) => r.score >= top * 0.65).slice(0, Math.max(0, limit)).map(({ id, item, score }) => ({ id, item, score: Math.round(score * 1000) / 1000 }));
}
