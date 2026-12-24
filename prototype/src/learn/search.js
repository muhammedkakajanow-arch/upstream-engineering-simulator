// Search over the equipment catalogue. Pure logic, works offline: no DOM, no index file.
// The learner may type or say either language, whatever language is selected: the selected one is
// searched first, the other one counts a little less. Handles case, ё/е, Russian word endings,
// English plurals and -ing/-ed, UK and US spelling, abbreviations, unfinished words and small
// typing or speech errors.
//
// The word lists below only match what a person types; nothing in them is shown.
import { HOTSPOTS, catalogueIn } from './equipmentCatalogue.js';
import { LANGS, getLang, perLang } from '../i18n/i18n.js';

/** Lowercase, ё → е, apostrophes dropped (driller's → drillers), everything except letters and digits becomes one space. */
export function normalizeText(text) {
  return String(text ?? '').toLowerCase().replace(/ё/g, 'е').replace(/['’‘`´]/g, '').replace(/[^a-zа-я0-9]+/g, ' ').trim();
}

// Words that belong together, and abbreviations that arrive letter by letter from speech recognition.
const JOINED = new Map([['draw works', 'drawworks'], ['draw work', 'drawworks'], ['cat walk', 'catwalk'], ['back pressure', 'backpressure'],
  ['spare parts', 'spareparts'], ['spare part', 'spareparts'],
  ...['bop', 'tds', 'mgs', 'vfd', 'spp', 'bha', 'pdc', 'prv', 'пво', 'свп', 'чрп', 'убт'].map((w) => [[...w].join(' '), w])]);
// UK spelling → the US spelling of the catalogue
const SPELLING = [[/^(travel|fuel|refuel|label|level|signal|channel|model)l(ing|ed|er)$/, '$1$2'], [/^(cen|me|li|fi)(t|b)re(s?)$/, '$1$2er$3'],
  [/^(col|lab|od|vap|harb)our/, '$1or'], [/^grey/, 'gray'], [/^(organ|pressur|stabil|equal|special)is(e|ed|es|er|ers|ing|ation)$/, '$1iz$2'],
  [/^mould/, 'mold'], [/^flair$/, 'flare'], [/^tyre/, 'tire'], [/^aluminium$/, 'aluminum']];

export function tokenize(text) {
  let line = ' ' + normalizeText(text).replace(/([a-zа-я])(\d)/g, '$1 $2') + ' ';
  for (const [apart, together] of JOINED) if (line.includes(' ' + apart + ' ')) line = line.replaceAll(' ' + apart + ' ', ' ' + together + ' ');
  return line.split(' ').filter(Boolean).map((w) => SPELLING.reduce((s, [from, to]) => s.replace(from, to), w));
}

// Longest first, so that "ями" wins over "и". Not a full stemmer: it only has to bring the
// case forms of the words in this catalogue together.
const ENDINGS = ['иями', 'ями', 'ами', 'ией', 'ого', 'его', 'ому', 'ему', 'ыми', 'ими', 'иях', 'иям', 'ьев', 'ая', 'яя', 'ое', 'ее', 'ые', 'ие',
  'ый', 'ий', 'ой', 'ей', 'ую', 'юю', 'ом', 'ем', 'ам', 'ям', 'ах', 'ях', 'ов', 'ев', 'ых', 'их', 'ым', 'им', 'ия', 'ии', 'ию', 'ью',
  'а', 'я', 'о', 'е', 'ы', 'и', 'у', 'ю', 'ь', 'й'];

// English words that only look like a plural or a verb form.
const WHOLE = new Set(['drawworks', 'casing', 'racking', 'drillstring']);

function stemEnglish(word) {
  if (word.length < 4 || WHOLE.has(word)) return word;
  let w = word;
  if (/[^aeiou]ies$/.test(w)) w = w.slice(0, -3) + 'y';
  else if (/(ss|x|z|ch|sh)es$/.test(w)) w = w.slice(0, -2);
  else if (/[^sui]s$/.test(w)) w = w.slice(0, -1);
  if (WHOLE.has(w)) return w;
  const verb = w.match(/^(.*[aeiouy].*)(ing|ed)$/);
  if (verb && verb[1].length >= 3 && !/eed$/.test(w)) {
    // living → live, but running → run and mixing → mix
    w = /^[^aeiou][aeiou][^aeiouwxy]$/.test(verb[1]) ? verb[1] + 'e' : verb[1].replace(/([bdgmnprt])\1$/, '$1');
  }
  return w.length > 4 && /[^e]e$/.test(w) ? w.slice(0, -1) : w;
}

/** Word without its ending; at least three letters stay. */
export function stem(word) {
  if (!/[а-я]/.test(word)) return stemEnglish(word);
  for (const e of ENDINGS) if (word.length - e.length >= 3 && word.endsWith(e)) return word.slice(0, -e.length);
  return word;
}

const isLatin = (word) => /[a-z]/.test(word);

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

// Every search compares each query word with the whole vocabulary, so the stems are kept.
const stems = new Map();
function keptStem(word) {
  let s = stems.get(word);
  if (s === undefined) {
    if (stems.size > 5000) stems.clear();
    stems.set(word, s = stem(word));
  }
  return s;
}

/**
 * How well one query word fits one catalogue word: 0 (no) … 1 (the same word).
 * typing: the word may be unfinished; false for whole sentences, where "win" is not a "winch".
 */
export function wordScore(q, w, typing = true) {
  if (q === w) return 1;
  const latin = isLatin(q);
  if (latin !== isLatin(w)) return 0;
  const qs = keptStem(q);
  const ws = keptStem(w);
  if (qs === ws) return 0.95;
  if (q.length >= (typing || !latin ? 3 : 5) && w.startsWith(q)) return 0.6 + 0.3 * (q.length / w.length);
  if (qs.length >= (latin ? 5 : 4) && ws.startsWith(qs)) return 0.6 + 0.2 * (qs.length / ws.length);
  // One error in a word of five letters or more, two in a word of nine or more. Short English words
  // differ too often by a single letter (stock and stack), so they have to be one letter longer.
  const len = Math.min(qs.length, ws.length);
  const longer = latin ? Math.max(qs.length, ws.length) >= 6 : Math.max(q.length, w.length) >= 5;
  const allowed = len >= 8 ? 2 : len >= (latin ? 5 : 4) && longer ? 1 : 0;
  if (allowed && qs[0] === ws[0]) {
    const d = Math.min(editDistance(q, w, allowed), editDistance(qs, ws, allowed));
    if (d <= allowed) return 0.62 - 0.12 * (d - 1);
  }
  return 0;
}

// words that say what to do, not what to look for
const STOP_WORDS = new Set(['где', 'куда', 'как', 'что', 'это', 'эта', 'этот', 'эти', 'мне', 'мой', 'тут', 'там', 'здесь', 'есть', 'находится', 'стоит',
  'покажи', 'покажите', 'найди', 'найдите', 'найти', 'ищу', 'открой', 'пожалуйста', 'какой', 'какая', 'такое', 'такой', 'такая', 'для', 'про', 'об',
  'о', 'в', 'на', 'и', 'с', 'к', 'у', 'из', 'от', 'по', 'под', 'при', 'за',
  // everyday words one letter away from a catalogue word (порода, мешки, свечи): not typing errors
  'погода', 'погоду', 'погоды', 'погоде', 'метка', 'метки', 'метку', 'меток', 'свет', 'света',
  'the', 'a', 'an', 'of', 'where', 'wheres', 'is', 'are', 'was', 'be', 'show', 'me', 'my', 'find', 'locate', 'located', 'search', 'looking', 'look', 'see', 'open', 'please',
  'what', 'whats', 'which', 'how', 'why', 'when', 'do', 'does', 'did', 'can', 'could', 'i', 'im', 'id', 'you', 'we', 'they', 'it', 'its', 'this', 'that', 'these', 'those', 'there', 'here',
  'in', 'on', 'at', 'to', 'for', 'from', 'by', 'with', 'and', 'or', 'not', 'about', 'tell', 'kept', 'called', 'want', 'need',
  'money', 'settings']);

const SHORT_FORMS = new Map([['mp', ['mud', 'pump']], ['prv', ['relief', 'valve']], ['dp', ['drill', 'pipe']], ['dc', ['drill', 'collar']]]);

/** Query words that carry meaning. */
export function queryTokens(query) {
  return tokenize(query).filter((t) => !STOP_WORDS.has(t)).flatMap((t) => SHORT_FORMS.get(t) || [t]);
}

const WEIGHT = { title: 1, label: 1, synonym: 0.97, part: 0.55 };
const OTHER_LANGUAGE = 0.93;

/** A catalogue prepared once per selected language: phrases of each item in both languages as word lists with a weight. */
const makeIndex = (list) => perLang((selected) => {
  const entries = list.map(() => []);
  for (const { id } of LANGS) catalogueIn(id, list).forEach((item, i) => {
    const phrases = [
      [WEIGHT.title, item.title], [WEIGHT.label, item.label], ...(item.say ? [[WEIGHT.title, item.say]] : []),
      ...item.synonyms.map((s) => [WEIGHT.synonym, s]),
      ...item.parts.map((p) => [WEIGHT.part, p.name]),
    ];
    for (const [weight, text] of phrases) entries[i].push({ weight: id === selected ? weight : weight * OTHER_LANGUAGE, words: tokenize(text) });
  });
  return { entries, vocabulary: [...new Set(entries.flatMap((phrases) => phrases.flatMap((p) => p.words)))] };
});
const indexes = new Map(); // one per catalogue: land and sea
function indexOf(list) {
  if (!indexes.has(list)) indexes.set(list, makeIndex(list));
  return indexes.get(list)(getLang());
}
const ELSEWHERE = 0.96; // the same thing on the other installation comes second

/** fits[i]: Map of the catalogue words that the query word i fits, with the score of each. */
function scoreItem(phrases, fits) {
  let best = 0;
  const bestPerToken = fits.map(() => 0);
  for (const { weight, words } of phrases) {
    let sum = 0;
    let used = 0;
    fits.forEach((fit, i) => {
      let s = 0;
      for (const w of words) s = Math.max(s, fit.get(w) || 0);
      if (s > 0) used += 1;
      sum += s;
      bestPerToken[i] = Math.max(bestPerToken[i], s * weight);
    });
    if (!used) continue;
    // a phrase that the query covers completely beats a longer phrase that only contains it
    const covered = Math.min(1, used / words.length);
    best = Math.max(best, weight * (sum / fits.length) * (0.75 + 0.25 * covered));
  }
  // words of the query may come from different phrases ("насос первый")
  const spread = (bestPerToken.reduce((a, b) => a + b, 0) / fits.length) * 0.8;
  // every query word should be found somewhere: missing words cost a lot
  const missing = bestPerToken.filter((s) => s === 0).length / fits.length;
  return Math.max(best, spread) * (1 - 0.6 * missing);
}

/**
 * Ranked search in both languages. Returns [{ id, item, score }], best first; score 0..1.
 * Equal scores keep the catalogue order of importance (priority, then position).
 * typing: false for a complete request instead of words typed into the search field.
 * list: the catalogue of the environment. station: where the visitor is, when the list covers
 * several installations; what is there comes before its twin on the other one.
 */
export function searchCatalogue(query, limit = 8, minScore = 0.35, { typing = true, list = HOTSPOTS, station = null } = {}) {
  const asked = queryTokens(query);
  const { entries, vocabulary } = indexOf(list);
  // words that no item knows ("где ХРАНЯТ трубы") only lower the score a little
  const fits = asked.flatMap((t) => {
    const fit = new Map(vocabulary.map((w) => [w, wordScore(t, w, typing)]).filter(([, s]) => s > 0));
    // two names written together: "mudpump"
    const start = fit.size ? null : vocabulary.find((w) => w.length > 2 && t.length - w.length > 2 && t.startsWith(w) && vocabulary.includes(t.slice(w.length)));
    return start ? [new Map([[start, 1]]), new Map([[t.slice(start.length), 1]])] : [fit];
  }).filter((fit) => fit.size > 0);
  if (!fits.length) return [];
  const known = 0.7 + 0.3 * Math.min(1, fits.length / asked.length);
  const found = list.map((item, order) => ({ id: item.id, item, score: scoreItem(entries[order], fits) * known * (station && item.station !== station ? ELSEWHERE : 1), order }))
    .filter((r) => r.score >= minScore)
    .sort((a, b) => b.score - a.score || a.item.priority - b.item.priority || a.order - b.order);
  // drop the weak tail when there is a clear winner
  const top = found.length ? found[0].score : 0;
  return found.filter((r) => r.score >= top * 0.65).slice(0, Math.max(0, limit)).map(({ id, item, score }) => ({ id, item, score: Math.round(score * 1000) / 1000 }));
}
