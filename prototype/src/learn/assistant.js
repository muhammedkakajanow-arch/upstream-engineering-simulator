// Offline helper for typed or spoken requests ("Show me the drawworks", «Зачем он нужен?»).
// Rule-based and pure: no network, no DOM, no simulation. It never invents an answer: facts come
// only from the equipment catalogue, everything else gets an honest "I do not know".
//
// A request may be in English or in Russian, whatever language is selected; the answer always comes
// in the selected language (after a request to switch, in the language just asked for).
//
// parseRequest(text, context) -> { intent, itemId?, value?, reply, suggestions? }
//   intent     one of INTENTS; the caller performs the action, the helper only names it
//              now and part answer from what is on the screen (context.now), answer from the prepared questions
//   itemId     catalogue id for show, explain, who, operate (and for a refused question about an item)
//   value      explain: 'about' | 'purpose' | 'parts' | 'connects'; tour: tour id;
//              geology: 'block' | 'well' | 'hole' | 'bit' | 'core' | a structure of src/app/geology.js;
//              station: 'rig' | 'platform'; dive: 'down' | 'up' (both only at sea);
//              find-game: 'easy' | 'normal' when the level was named; operate: 'none' when the item
//              has no training mode (show its card instead); unknown: the reason
//              answer: id in ./questions.js; now: 'screen' | 'task' | 'why'; part: id of the part;
//              next, prev during an exercise: 'open' when that is not possible yet;
//              ('empty' | 'no-item' | 'not-here' | 'numbers' | 'procedure' | 'control' | 'smalltalk' | 'not-understood')
//   reply      ready text to show and to speak
//   suggestions  two or three phrases that do work (intent 'unknown' and 'help')
// context: { openItem?: catalogue id of the open card, inTour?: boolean, lastReply?: string,
//            canOperate?: (itemId) => boolean, which items have a training mode (default: all),
//            list?: the catalogue of the environment (default: land),
//            station?: the installation where the visitor is; given only at sea,
//            offers?: which of tour, find-game, quiz, console, geology there are here (default: all),
//            now?: what is going on (./coach.js): { lesson, screen, task, why, next, back, part, parts },
//            tours?: { site, mud, oil?, platform? }, tour ids: around everything, along the mud, along the
//            oil and gas, on the platform (default: the tours on land) }
// Replies whose text would be wrong at sea have a second one there, with the key sea-….
//
// The texts are in src/i18n/locales/<lang>/assistant.json. What people may say is in
// assistant/en.js and assistant/ru.js; each of them exports:
//   clean(line)          removes phrases that would mislead the rules
//   politeness           { greets, thanks } patterns
//   isCommand(token)     the word asks for something and does not name equipment
//   isRig, isVague, isMud(token)   the rig as a whole; words that name nothing alone; the mud
//   isPerson(subject)    the subject is a member of the crew
//   stationWords(token), stationOf(tokens)   at sea: words that name an installation; which one is meant
//   signs({ line, tokens, subject, named })   what the request contains, by the names used below
import { HOTSPOTS } from './equipmentCatalogue.js';
import { spokenTitle } from './hotspots.js';
import { CLUES } from './findGame.js';
import { searchCatalogue, stem, tokenize } from './search.js';
import { seeOf } from './questions.js';
import { bindText, getLang, has, raw, t } from '../i18n/i18n.js';
import en from './assistant/en.js';
import ru from './assistant/ru.js';

export const INTENTS = ['show', 'explain', 'who', 'answer', 'now', 'part', 'exercises', 'operate', 'next', 'prev', 'stop', 'tour', 'find-game', 'quiz', 'walk', 'console', 'overview', 'geology',
  'station', 'dive', 'night', 'day', 'sound-on', 'sound-off', 'voice-on', 'voice-off', 'voice-slower', 'voice-faster', 'lang-en', 'lang-ru', 'repeat', 'help', 'unknown'];

/** Fixed replies, always in the selected language. */
export const REPLIES = bindText({}, 'assistant.replies', ['next', 'prev', 'noTour', 'stop', 'mud-path', 'site-tour', 'find-game', 'quiz', 'walk', 'console', 'noTraining', 'overview', 'sea-tour', 'sea-mud', 'oil-path', 'geology', 'geology-hole', 'geology-bit', 'geology-core',
  'exercises', 'noMistake', 'notNow', 'stepOpen', 'endsLesson', 'quiet', 'lessonDone', 'voice-slower', 'voice-faster',
  'night', 'day', 'sound-on', 'sound-off', 'voice-on', 'voice-off', 'lang-en', 'lang-ru', 'nothingToRepeat', 'help', 'hello', 'thanks', 'empty', 'noItem', 'noSuchItem', 'numbers', 'procedure',
  'control', 'notUnderstood', 'station-rig', 'station-platform', 'about-rig', 'about-platform', 'dive-down', 'dive-up', 'notHere', 'sea-hello', 'sea-help', 'sea-geology', 'sea-overview', 'sea-control', 'sea-notUnderstood']);

const CABIN = 'hs-driller-cabin';
const lowerFirst = (s) => s.charAt(0).toLowerCase() + s.slice(1);
const sentence = (s) => s.charAt(0).toUpperCase() + s.slice(1) + '.';
const LAND = { list: HOTSPOTS, station: null };
const LAND_TOURS = { site: 'site-tour', mud: 'mud-path' };
const searchIn = ({ list, station }) => (tokens, limit, minScore) => searchCatalogue(tokens.join(' '), limit, minScore, { typing: false, list, station });

/** Request rules by the words of the request itself, not by the selected language. */
function rulesFor(tokens) {
  const cyrillic = tokens.some((w) => /[а-я]/.test(w));
  const latin = tokens.some((w) => /[a-z]/.test(w));
  if (!cyrillic || !latin) return cyrillic ? ru : latin ? en : { en, ru }[getLang()];
  // «покажи top drive»: the words around the name decide
  const count = (rules) => tokens.filter(rules.isCommand).length;
  return count(en) > count(ru) ? en : ru;
}

/** The equipment named in the request, or null. */
function namedItem(tokens, rules, find, station) {
  const subject = tokens.filter((w) => !rules.isCommand(w));
  if (station) {
    // "the helideck of the platform", "the crane on the rig": the installation is said, the rest names the thing
    // but "the wellhead platform" is itself the name of a thing
    const [whole] = subject.length > 1 ? find(subject, 1, 0.87) : [];
    if (whole) return { item: whole.item, subject };
    const rest = subject.filter((w) => !rules.stationWords(w));
    const best = rest.length ? find(rest, 1, 0.5)[0] : null;
    if (best) return { item: best.item, subject };
    if (!rest.length && subject.length) return { item: null, subject };
  }
  const telling = subject.filter((w) => !rules.isVague(w));
  // a name made only of such words has to be complete: "company man"
  if (!telling.length) return { item: subject.length > 1 ? (find(subject, 1, 0.9)[0] || { item: null }).item : null, subject };
  if (telling.length < subject.length && !find(telling, 1).length) return { item: null, subject };
  let [best] = find(subject, 1, 0.5);
  if (!best) {
    // «куда идёт РАСТВОР после стояка»: the mud is what moves, the other word names the equipment
    const rest = subject.filter((w) => !rules.isMud(w));
    if (rest.length < subject.length) [best] = find(rest, 1, 0.5);
  }
  // "where does the CREW eat"
  if (!best) [best] = find(telling, 1, 0.6);
  // «ВЪЕЗД на площадку»: two places are named, the first word is the one that is meant
  if (!best) [best] = find([subject[0]], 1, 0.9);
  return { item: best ? best.item : null, subject };
}

/** Name that fits after "Show me …" and "Tell me about …" (in Russian the accusative). */
function nameInRequest(h) {
  if (h.ask) return h.ask;
  const key = 'assistant.names.' + h.id;
  if (has(key)) return t(key);
  return CLUES[h.id] ? CLUES[h.id].name.slice(t('assistant.cluePrefix').length) : lowerFirst(spokenTitle(h));
}
const suggest = (kind, h) => t('assistant.suggest.' + kind, { name: nameInRequest(h), title: lowerFirst(spokenTitle(h)) });
const showReply = (h) => ({ intent: 'show', itemId: h.id, reply: t('assistant.say.show', { title: lowerFirst(spokenTitle(h)) }) });

function explain(item, value) {
  const title = spokenTitle(item) + '. ';
  const reply = {
    about: () => title + item.what + ' ' + item.purpose,
    purpose: () => title + item.purpose,
    parts: () => title + t('assistant.say.parts', { list: item.parts.map((p) => lowerFirst(p.name)).join(', ') }),
    connects: () => title + item.connects.map((c) => sentence(c.how)).join(' '),
  }[value]();
  return { intent: 'explain', itemId: item.id, value, reply };
}

function operate(item, canOperate) {
  if (item.id === CABIN) return { intent: 'console', reply: REPLIES.console };
  if (!canOperate(item.id)) return { intent: 'operate', itemId: item.id, value: 'none', reply: REPLIES.noTraining };
  return { intent: 'operate', itemId: item.id, reply: t('assistant.say.operate', { title: lowerFirst(spokenTitle(item)) }) };
}

/** The prepared question that this line asks, or null. */
export const questionIn = (line, rules) => { const s = ' ' + line + ' ', at = rules === en ? line : s; const q = rules.questions.find(([, ...all]) => all.every((re) => re.test(at))); return q ? q[0] : null; };
/** A phrase that shows something fitting to the answer of a prepared question. */
export function seePhrase(id, list, station) {
  const see = seeOf(id, Boolean(station)), it = see && see.item && list.find((h) => h.id === see.item);
  return it ? suggest('show', it) : see && see.geology ? t('assistant.suggest.geology.' + see.geology) : null;
}
/**
 * A part of the machine of the present exercise that the words name; null when none or when several fit equally.
 * "Gauge before the choke", "gauge behind the choke": between names that fit equally, the small words (all of them: line) decide.
 */
function partIn(subject, parts, line) {
  const said = [...new Set(subject.map(stem))], all = new Set(line.map(stem));
  if (!said.length) return null;
  const share = (own, has) => own.filter(has).length / own.length;
  const found = parts.map((p) => { const own = [...new Set(tokenize(p.name).map(stem))]; return { p, fits: said.every((w) => own.includes(w)), part: share(own, (w) => said.includes(w)), near: share(own, (w) => all.has(w)) }; })
    .filter((x) => x.fits).sort((a, b) => b.part - a.part || b.near - a.near);
  const [best, next] = found;
  return best && (!next || best.part > next.part || best.near > next.near) ? { ...best.p, whole: best.part === 1 || best.near === 1 } : null;
}

const phrases = (kind, station) => raw('assistant.suggest.' + (station ? 'sea-' : '') + kind);
function answerUnknown(station, value, reply, item, suggestions) {
  const out = { intent: 'unknown', value, reply };
  if (item) out.itemId = item.id;
  out.suggestions = suggestions || (item ? [suggest('show', item), suggest('tell', item)] : phrases('default', station));
  // the phrases that do work are part of the answer, so they are also heard
  out.reply = reply + ' ' + t('assistant.say.try', { a: out.suggestions[0], b: out.suggestions[1] });
  return out;
}

export function parseRequest(text, context) {
  const ctx = context || {};
  const place = ctx.list ? { list: ctx.list, station: ctx.station || null } : LAND;
  const { station } = place;
  const words = tokenize(text);
  if (!words.length) return { intent: 'unknown', value: 'empty', reply: REPLIES.empty, suggestions: phrases('default', station) };
  const unknown = (value, reply, item = null, suggestions = null) => answerUnknown(station, value, reply, item, suggestions);
  const say = (key) => (station && REPLIES['sea-' + key]) || REPLIES[key];
  const offers = (what) => !ctx.offers || ctx.offers.includes(what);
  const notHere = () => unknown('not-here', REPLIES.notHere);
  const rules = rulesFor(words);

  // ---- "hello, show me the pump": the request counts, not the greeting
  const said = words.join(' ');
  const { greets, thanks } = rules.politeness;
  const bare = said.replace(greets, ' ').replace(thanks, ' ').replace(/\s+/g, ' ').trim();
  if (bare !== said) {
    const rest = bare ? parseRequest(bare, ctx) : null;
    if (rest && !(rest.intent === 'unknown' && ['no-item', 'not-understood'].includes(rest.value))) return rest;
    return unknown('smalltalk', said.search(greets) >= 0 ? say('hello') : REPLIES.thanks);
  }

  const line = rules.clean(said);
  const tokens = line.split(' ').filter(Boolean);
  const { item: named, subject } = namedItem(tokens, rules, searchIn(station ? { ...place, station: rules.stationOf(tokens) || station } : place), station);
  const s = rules.signs({ line, tokens, subject, named });
  const open = place.list.find((h) => h.id === ctx.openItem) || null;
  const item = named || (subject.length ? null : open);
  const canOperate = typeof ctx.canOperate === 'function' ? ctx.canOperate : () => true;
  const now = ctx.now || {};
  const simple = (intent, reply = say(intent), value) => (value === undefined ? { intent, reply } : { intent, value, reply });
  const noItem = () => unknown('no-item', subject.length ? REPLIES.noSuchItem : REPLIES.noItem);

  // ---- application commands
  if (s.language) {
    const to = s.language === 'other' ? (getLang() === 'en' ? 'ru' : 'en') : s.language;
    return simple('lang-' + to, t('assistant.replies.lang-' + to, null, to));
  }
  if (s.slower) return simple('voice-slower');
  if (s.faster) return simple('voice-faster');
  if (ctx.now) {
    if (s.why) return simple('now', !now.lesson ? REPLIES.notNow : now.why || REPLIES.noMistake, 'why');
    if (s.now && now.task) return simple('now', now.task, 'task');
    if (s.screen && now.screen) return simple('now', now.screen, 'screen');
  }
  if (s.repeats) return simple('repeat', ctx.lastReply || REPLIES.nothingToRepeat);
  if (s.voice) return simple(s.off || s.quieter ? 'voice-off' : 'voice-on');
  if (s.sound) return simple(s.off || s.quieter ? 'sound-off' : 'sound-on');
  if (s.quits && now.lesson && !s.training && !s.exercises) return simple('stop', REPLIES.quiet, 'reading'); // a bare "stop" ends no exercise
  if (s.quits && (s.tour || s.game || s.walk || s.card || s.training || (!named && !s.asks))) return simple('stop');
  if ((!s.asks || s.sets) && !named && (s.night || s.day)) return simple(s.day !== s.off ? 'day' : 'night');
  const partSaid = now.lesson && subject.length ? partIn(subject, now.parts || [], tokens) : null;
  if (s.quiz && !(partSaid && partSaid.whole)) return offers('quiz') ? simple('quiz') : notHere(); // "the test header valve" is a thing, "test me" a wish
  if (s.game) return offers('find-game') ? simple('find-game', REPLIES['find-game'], s.level) : notHere();

  const question = s.procedure ? null : questionIn(line, rules); // "what to do when the well kicks" gets no steps, only the refusal below

  // ---- tours
  const tours = ctx.tours || LAND_TOURS;
  const tourTo = (kind) => (offers('tour') ? simple('tour', REPLIES[tours[kind]], tours[kind]) : notHere());
  if (s.tour || s.introduces) return tourTo(s.mud ? 'mud' : tours.oil && s.oil ? 'oil' : station && rules.stationOf(tokens) === 'platform' ? 'platform' : 'site');
  if (s.mudLoop) return tourTo('mud');
  if (tours.oil && s.oilWay) return tourTo('oil');

  // ---- at sea: under water and up again, to the other installation
  if (station) {
    if (s.dive && !(s.asks && question)) return simple('dive', REPLIES['dive-' + s.dive], s.dive);
    const where = subject.length && subject.every(rules.stationWords) ? rules.stationOf(subject) : null;
    if (where && !s.who && !s.numbers && !s.walk) {
      const tells = s.wantsStory || s.purpose || s.parts ? REPLIES['about-' + where] : null;
      return where === station ? simple('overview', tells || say('overview')) : simple('station', tells || REPLIES['station-' + where], where);
    }
  }

  // ---- the machine of the exercise and its parts
  if (now.lesson && !s.who && !s.procedure) {
    const part = subject.length ? partSaid : (s.wantsStory || s.purpose) && !s.connects && !s.parts ? now.part : null;
    if (part && (!s.numbers || part.whole)) return simple('part', part.name + '. ' + part.text, part.id);
  }
  // ---- prepared questions about drilling
  if (question) {
    const see = seePhrase(question, place.list, station), out = { intent: 'answer', value: question, reply: t(`assistant.answers.${question}.text`) };
    return see ? { ...out, suggestions: [see] } : out;
  }

  // ---- questions that must not be answered with a guess
  if (s.numbers) return unknown('numbers', REPLIES.numbers, named);
  // a machine is not operated by a request, but the learner may be offered its training mode
  const tryIt = named && canOperate(named.id) ? [suggest('operate', named), suggest('tell', named)] : null;
  if (s.procedure) return unknown('procedure', REPLIES.procedure, named, tryIt);
  // ---- the ground below the rig
  if (s.rocks && (!named || s.geology || s.rocks === 'hole' || (s.rocks === 'bit' && (station || named.id === 'hs-bit')) || named.id === 'hs-ju-seabed')) return !offers('geology') ? notHere() : simple('geology', REPLIES['geology-' + s.rocks] || say('geology'), s.rocks);
  if (s.trains) {
    if (item && (named || s.pointsAt || item.id !== CABIN)) return operate(item, canOperate);
    if (s.pointsAt || (subject.length && !subject.every((w) => rules.isMud(w) || rules.isRig(w)))) return noItem();
    return (s.exercises && !subject.length) || !offers('console') ? simple('exercises') : simple('console');
  }
  if (named && (s.controls || (s.opens && named.system === 'wellcontrol')) && !s.console) return unknown('control', say('control'), named, tryIt);

  // ---- views, then moving through a tour, then help
  if (s.walk) return simple('walk');
  if (s.console || (s.inside && named && named.id === CABIN)) return offers('console') ? simple('console') : notHere();
  const wholeRig = subject.length > 0 && subject.every(rules.isRig);
  if (s.whole || (wholeRig && s.shows)) return simple('overview');
  const step = (intent) => now.lesson ? (now[intent === 'next' ? 'next' : 'back'] ? simple(intent) : simple(intent, (intent === 'next' ? REPLIES.stepOpen + ' ' : '') + now.task, 'open')) : simple(intent, ctx.inTour === false ? REPLIES.noTour : REPLIES[intent]);
  if (!named && !s.mud) {
    if (s.next) return step('next');
    if (s.back) return step('prev');
  }
  if (s.help && !named) {
    const examples = phrases('help', station);
    return { intent: 'help', reply: say('help') + ' ' + t('assistant.say.example', { a: examples[0] }), suggestions: examples };
  }

  // ---- questions about equipment and the people who work with it
  if (s.who || (named && rules.isPerson(subject) && s.wantsStory)) return item ? { intent: 'who', itemId: item.id, reply: spokenTitle(item) + '. ' + item.who } : noItem();
  if (item && s.connects) return explain(item, 'connects');
  if (s.purpose) return item ? explain(item, 'purpose') : noItem();
  if (s.parts || (s.partWord && item)) return item ? explain(item, 'parts') : noItem();
  if (s.wantsShow && item) return showReply(item);
  if (s.wantsStory && wholeRig) return tourTo('site');
  if (item && (s.wantsStory || (named && s.asks))) return explain(item, 'about');
  if (s.wantsShow || s.wantsStory) return noItem();
  // only a name: show it
  if (named) return showReply(named);
  return unknown('not-understood', say('notUnderstood'));
}
