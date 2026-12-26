// Voice layer (ROADMAP 1d.6, languages 1e.2): one small interface over interchangeable free providers.
//   canSpeak(lang) canListen(lang) -> boolean     speak(text, lang, rate) -> Promise<boolean>     stop()
//   status() -> { en: { speak, listen }, ru: { speak, listen } }, each 'yes' | 'no' | 'unknown'
//   listen(lang) -> Promise<string>, '' when nothing was heard; rejects with the reason
// Providers: the Android system engines through the in-app plugin UesVoice, the browser's Web
// Speech API, and silence. No paid service and no key. Everything works without sound: text is
// always on the screen, and speech never blocks a step.
//
// Speech follows the language of the application. A separate voice language can be chosen with
// setVoiceLang(); it decides what is recognised and which text a caller is asked for. A ready text
// is always read by a voice of its own language: a Russian voice reading English helps nobody.
import { registerPlugin, Capacitor } from '@capacitor/core';
import { LANGS, getLang as appLang, langInfo, onLang, perLang, raw, t } from '../i18n/i18n.js';

export const VOICE_LANG_KEY = 'use.voiceLang';
export const VOICE_SPEED_KEY = 'use.voiceSpeed';
/** How fast texts are read: a factor on the usual speed of the engine. */
export const SPEEDS = { slow: 0.78, normal: 0.98, fast: 1.2 };
/** How long a browser may take to name its voices before an empty list counts as "none". */
export const VOICES_WAIT_MS = 4000;

/** Language that a text is written in, null when it has no letters. */
export const textLang = (text) => (/[а-яё]/i.test(text) ? 'ru' : /[a-z]/i.test(text) ? 'en' : null);
/** 'en-US', 'en_GB' and 'EN' are all English. */
const isLang = (tag, lang) => String(tag || '').toLowerCase().split(/[-_]/)[0] === lang;

const escaped = (s) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
const spelled = perLang((lang) => raw('voice.words', lang).map(([word, say]) => [new RegExp('(^|[^\\p{L}\\p{N}])' + escaped(word) + '(?=s?(?![\\p{L}\\p{N}]))', 'gu'), '$1' + say]));

/** Text prepared for speech: signs and abbreviations that engines read badly are replaced or dropped. */
export function speakable(text, lang = textLang(String(text || '')) || appLang()) {
  let s = String(text || '').replace(/[«»"“”„]/g, '').replace(/’/g, "'").replace(/№\s*|\bNo\.\s*(?=\d)/g, t('voice.number', null, lang) + ' ');
  for (const [word, say] of spelled(lang)) s = s.replace(word, say);
  return s.replace(/\s*[—–]\s*|\s+·\s+/g, ', ').replace(/\s+/g, ' ').replace(/ ,/g, ',').trim();
}

/** Long texts are cut at sentence ends: some engines stop after about 200 characters. */
export function splitForSpeech(text, max = 180, lang = undefined) {
  const out = [];
  // a full stop inside a number or a word ends nothing
  for (const s of speakable(text, lang).match(/(?:[^.!?]|[.!?]+(?=[^\s.!?]))+[.!?]*/g) || []) {
    const part = s.trim();
    if (!part) continue;
    if (out.length && out[out.length - 1].length + part.length + 1 <= max) out[out.length - 1] += ' ' + part;
    else out.push(part);
  }
  return out;
}

const forAll = (make) => Object.fromEntries(LANGS.map(({ id }) => [id, make(id)]));
const sameForAll = (value) => () => forAll(() => ({ speak: value, listen: value }));

export const silentProvider = { name: 'silent', canSpeak: () => false, canListen: () => false, status: sameForAll('no'), speak: async () => false, stop() {}, listen: async () => '' };

export function webProvider(win = window, { onChange = () => {} } = {}) {
  const synth = win.speechSynthesis;
  const Rec = win.SpeechRecognition || win.webkitSpeechRecognition;
  // A browser does not say in advance which languages it recognises, so it is unknown until tried.
  const listens = forAll(() => (Rec ? 'unknown' : 'no'));
  let waiting = Boolean(synth);
  let token = 0;
  let rec = null;
  let current = null; // some browsers drop an utterance that nothing refers to, and its end is never reported
  const voices = () => (synth && synth.getVoices()) || [];
  // voices on the device first: the others send the text to their provider
  const voiceFor = (lang) => {
    const own = voices().filter((v) => isLang(v.lang, lang));
    const exact = (v) => String(v.lang).replace('_', '-') === langInfo(lang).bcp47;
    return own.find((v) => v.localService && exact(v)) || own.find((v) => v.localService) || own.find(exact) || own[0] || null;
  };
  const speaks = (lang) => (voiceFor(lang) ? 'yes' : waiting && !voices().length ? 'unknown' : 'no');
  if (synth) {
    if (synth.addEventListener) synth.addEventListener('voiceschanged', () => onChange());
    if (!voices().length) setTimeout(() => { waiting = false; onChange(); }, VOICES_WAIT_MS);
  }
  const set = (langs, value) => {
    const before = JSON.stringify(listens);
    for (const l of langs) listens[l] = value;
    if (JSON.stringify(listens) !== before) onChange();
  };
  return {
    name: 'web',
    canSpeak: (lang = appLang()) => speaks(lang) === 'yes',
    canListen: (lang = appLang()) => listens[lang] !== 'no',
    status: () => forAll((l) => ({ speak: speaks(l), listen: listens[l] })),
    async speak(text, lang = appLang(), rate = SPEEDS.normal) {
      const voice = voiceFor(lang);
      if (!voice) return false;
      const mine = ++token;
      synth.cancel();
      for (const part of splitForSpeech(text, undefined, lang)) {
        if (mine !== token) return false;
        await new Promise((resolve) => {
          const u = new win.SpeechSynthesisUtterance(part);
          u.lang = voice.lang;
          u.voice = voice;
          u.rate = rate;
          u.onend = u.onerror = resolve;
          current = u;
          synth.speak(u);
        });
      }
      return mine === token;
    },
    stop() { token += 1; current = null; if (synth) synth.cancel(); if (rec) rec.abort(); },
    listen(lang = appLang()) {
      if (!Rec) return Promise.resolve('');
      if (rec) rec.abort();
      return new Promise((resolve, reject) => {
        const r = new Rec();
        rec = r;
        r.lang = langInfo(lang).bcp47;
        r.interimResults = false;
        let text = '';
        r.onresult = (e) => { text = e.results[0][0].transcript; set([lang], 'yes'); };
        r.onerror = (e) => {
          const reason = e.error || 'recognition failed';
          if (reason === 'no-speech' || reason === 'aborted') return; // onend follows: nothing was heard
          if (reason === 'language-not-supported') set([lang], 'no');
          if (reason === 'service-not-allowed') set(Object.keys(listens), 'no');
          reject(new Error(reason));
        };
        r.onend = () => { if (rec === r) rec = null; resolve(text); };
        r.start();
      });
    },
  };
}

/** plugin.available() -> { tts: { en, ru }, stt, languages? }, languages = list of tags when the device names them. */
export async function androidProvider(plugin, { onChange = () => {} } = {}) {
  const info = await plugin.available();
  const tts = info.tts || {};
  const named = Array.isArray(info.languages) && info.languages.length > 0 ? info.languages : null;
  const listens = forAll((l) => (!info.stt ? 'no' : !named ? 'unknown' : named.some((tag) => isLang(tag, l)) ? 'yes' : 'no'));
  return {
    name: 'android',
    canSpeak: (lang = appLang()) => Boolean(tts[lang]),
    canListen: (lang = appLang()) => listens[lang] !== 'no',
    status: () => forAll((l) => ({ speak: tts[l] ? 'yes' : 'no', listen: listens[l] })),
    async speak(text, lang = appLang(), rate = SPEEDS.normal) {
      if (!tts[lang]) return false;
      await plugin.speak({ text: speakable(text, lang), lang, rate });
      return true;
    },
    stop() { plugin.stop().catch(() => {}); },
    async listen(lang = appLang()) {
      const r = await plugin.listen({ prompt: t('voice.prompt', null, lang), lang });
      if (r.text && listens[lang] === 'unknown') { listens[lang] = 'yes'; onChange(); }
      return r.text || '';
    },
  };
}

function stored(key, allowed, usual) {
  try {
    const v = globalThis.localStorage && globalThis.localStorage.getItem(key);
    return allowed.includes(v) ? v : usual;
  } catch (e) { return usual; }
}
const keep = (key, value) => { try { globalThis.localStorage.setItem(key, value); } catch (e) { /* private window: the choice lasts for this visit */ } };

/** Two plain sentences for the settings screen: { speak, listen }. */
export function statusText(status, lang) {
  const language = t('voice.language.' + lang);
  return { speak: t('voice.speak.' + status[lang].speak, { language }), listen: t('voice.listen.' + status[lang].listen, { language }) };
}

/**
 * Picks a provider; never throws. onChange runs when the provider becomes known and whenever
 * something that a screen may show changes: voices, recognition, language. onSpeaking(true | false):
 * a text is being read, or nothing any more. The microphone is used only inside listen(), once per call.
 */
export function createVoice({ win = window, onChange = () => {}, onSpeaking = () => {}, getLang = appLang } = {}) {
  let provider = silentProvider;
  let known = false;
  let wanted = false;
  let choice = stored(VOICE_LANG_KEY, LANGS.map((l) => l.id), 'auto');
  let speed = stored(VOICE_SPEED_KEY, Object.keys(SPEEDS), 'normal');
  let last = null; // what was to be read last, whether the voice is on or not
  let turn = 0, speaking = false;
  const lang = () => (choice === 'auto' ? getLang() : choice);
  const ready = (async () => {
    await null; // let the caller finish its own setup before onChange can run
    try {
      if (Capacitor.isNativePlatform()) provider = await androidProvider(registerPlugin('UesVoice'), { onChange });
      else provider = webProvider(win, { onChange });
    } catch (e) { provider = silentProvider; }
    known = true;
    onChange();
  })();
  const canSpeak = (l = lang()) => provider.canSpeak(l);
  /** text: a string, or (lang) => string for callers that can give it in the chosen voice language. */
  const speak = (text) => {
    const s = String((typeof text === 'function' ? text(lang()) : text) || '');
    if (!s) return Promise.resolve(false);
    last = text;
    const l = textLang(s) || lang(), mine = ++turn;
    if (!provider.canSpeak(l)) return Promise.resolve(false);
    busy(true);
    return provider.speak(s, l, SPEEDS[speed]).catch(() => false).then((done) => { if (mine === turn) busy(false); return done; });
  };
  const busy = (on) => { if (on !== speaking) { speaking = on; onSpeaking(on); } };
  const hush = () => { turn += 1; provider.stop(); busy(false); };
  // a sentence of the old language must not run on; narration goes on if the new one has a voice
  onLang(() => { hush(); last = null; onChange(); });
  return {
    ready,
    get provider() { return provider.name; },
    get enabled() { return wanted && canSpeak(); },
    /** 'auto' (as the application), 'en' or 'ru' */
    get voiceLang() { return choice; },
    /** The language in use now. */
    get lang() { return lang(); },
    setVoiceLang(id) {
      if (id !== 'auto' && !LANGS.some((l) => l.id === id)) return false;
      choice = id;
      keep(VOICE_LANG_KEY, id);
      hush();
      onChange();
      return true;
    },
    /** 'slow', 'normal' or 'fast'; holds from the next sentence on. */
    get speed() { return speed; },
    setSpeed(id) {
      if (!SPEEDS[id]) return false;
      speed = id;
      keep(VOICE_SPEED_KEY, id);
      return true;
    },
    get speaking() { return speaking; },
    /** The text that was to be read last, or null. */
    get last() { return last; },
    canSpeak,
    canListen: (l = lang()) => provider.canListen(l),
    status: () => (known ? provider.status() : sameForAll('unknown')()),
    setEnabled(on) { wanted = Boolean(on) && canSpeak(); if (!wanted) hush(); return wanted; },
    /** Narration: only when the learner switched the voice on. */
    narrate(text) { if (!text) return; if (wanted) speak(text); else last = text; },
    /** One card on request, even while automatic narration is off. */
    say: speak,
    stop: hush,
    /** One question: the microphone is open until it was heard, never before or after. */
    listen: (l = lang()) => { hush(); return provider.listen(l); },
  };
}
