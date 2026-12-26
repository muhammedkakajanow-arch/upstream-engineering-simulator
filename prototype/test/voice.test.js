import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { SPEEDS, VOICE_LANG_KEY, VOICE_SPEED_KEY, VOICES_WAIT_MS, androidProvider, createVoice, silentProvider, speakable, splitForSpeech, statusText, textLang, webProvider } from '../src/voice/voice.js';
import { DEFAULT_LANG, LANGS, setLang } from '../src/i18n/i18n.js';
import { HOTSPOTS } from '../src/learn/equipmentCatalogue.js';

const EN = { lang: 'en-US', name: 'en', localService: true };
const EN_GB = { lang: 'en-GB', name: 'gb', localService: true };
const EN_NET = { lang: 'en-US', name: 'net', localService: false };
const RU = { lang: 'ru_RU', name: 'ru', localService: true }; // Android browsers write an underscore

/** Fake browser speech objects. `voices` may be changed later; `heard` decides what the recogniser answers. */
function browser({ voices = [], synth = true, rec = true, heard = () => ({ text: 'where is the pump' }) } = {}) {
  const win = { said: [], asked: [], voices, cancelled: 0, hold: false, changed: [] };
  if (synth) {
    win.speechSynthesis = {
      getVoices: () => win.voices,
      cancel() { win.cancelled += 1; if (win.last) { const u = win.last; win.last = null; u.onend(); } },
      speak(u) { win.said.push([u.voice.name, u.lang, u.text]); if (win.hold) win.last = u; else u.onend(); },
      addEventListener: (type, fn) => win.changed.push(fn),
    };
    win.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
  }
  if (rec) {
    win.webkitSpeechRecognition = class {
      start() {
        win.asked.push(this.lang);
        const r = heard(this.lang);
        if (r.text) this.onresult({ results: [[{ transcript: r.text }]] });
        if (r.error) this.onerror({ error: r.error });
        if (!r.pending) this.onend();
      }
      abort() { this.onerror({ error: 'aborted' }); this.onend(); }
    };
  }
  return win;
}
const started = async (win, options = {}) => { const v = createVoice({ win, ...options }); await v.ready; return v; };

beforeEach(() => { setLang('en', { persist: false }); });
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); setLang(DEFAULT_LANG, { persist: false }); });

describe('voice: text for speech', () => {
  it('replaces signs and abbreviations in both languages', () => {
    expect(speakable('“Mud pump No. 2” — the BOP’s neighbor')).toBe("Mud pump number 2, the B O P's neighbor");
    expect(speakable('Two BOPs, 90 SPM')).toBe('Two B O Ps, 90 strokes per minute');
    expect(speakable('«Насос № 1» — рядом с ПВО, 90 ход/мин')).toBe('Насос номер 1, рядом с пэ вэ о, 90 ходов в минуту');
    expect(speakable('Блок превенторов (BOP)')).toBe('Блок превенторов (би о пи)');
    expect(speakable('SPMX BOPPER')).toBe('SPMX BOPPER');
    expect(speakable(null)).toBe('');
  });
  it('knows the language of a text', () => {
    expect(['Mud pump', 'Буровой насос', 'Блок BOP', '12 — 3'].map(textLang)).toEqual(['en', 'ru', 'ru', null]);
  });
  it('cuts at sentence ends, not inside numbers', () => {
    expect(splitForSpeech('It is 3.5 now. Is it? Yes!', 10)).toEqual(['It is 3.5 now.', 'Is it?', 'Yes!']);
    expect(splitForSpeech('One. Two. Three.', 9)).toEqual(['One. Two.', 'Three.']);
    expect(splitForSpeech('')).toEqual([]);
  });
  it('leaves no abbreviation and no sign in the equipment titles', () => {
    for (const { id } of LANGS) {
      setLang(id, { persist: false });
      for (const h of HOTSPOTS) expect(speakable(h.title), id + ' ' + h.id).not.toMatch(/№|No\.|[«»“”—]|[A-ZА-ЯЁ]{2,}/);
    }
  });
});

describe('voice: browser', () => {
  it('reads each language with a voice of that language, voices on the device first', async () => {
    const win = browser({ voices: [EN_NET, EN_GB, RU, EN] });
    const p = webProvider(win);
    expect(await p.speak('Mud pump.', 'en')).toBe(true);
    expect(await p.speak('Буровой насос.', 'ru')).toBe(true);
    win.voices = [EN_NET, EN_GB];
    expect(await p.speak('Mast.', 'en')).toBe(true);
    win.voices = [EN_NET];
    expect(await p.speak('Bit.', 'en')).toBe(true);
    expect(await p.speak('Долото.', 'ru')).toBe(false);
    expect(win.said).toEqual([['en', 'en-US', 'Mud pump.'], ['ru', 'ru_RU', 'Буровой насос.'], ['gb', 'en-GB', 'Mast.'], ['net', 'en-US', 'Bit.']]);
  });

  it('says what is available and what is not', () => {
    expect(webProvider(browser({ voices: [EN], rec: false })).status()).toEqual({ en: { speak: 'yes', listen: 'no' }, ru: { speak: 'no', listen: 'no' } });
    expect(webProvider(browser({ voices: [EN, RU] })).status()).toEqual({ en: { speak: 'yes', listen: 'unknown' }, ru: { speak: 'yes', listen: 'unknown' } });
    expect(webProvider(browser({ synth: false, rec: false })).status()).toEqual(silentProvider.status());
  });

  it('waits a little for the list of voices, then calls it empty', () => {
    vi.useFakeTimers();
    const changes = [];
    const win = browser({ voices: [] });
    const p = webProvider(win, { onChange: () => changes.push(p.status().en.speak) });
    expect([p.status().en.speak, p.canSpeak('en')]).toEqual(['unknown', false]);
    vi.advanceTimersByTime(VOICES_WAIT_MS);
    expect(p.status().en.speak).toBe('no');
    win.voices = [EN];
    win.changed.forEach((fn) => fn());
    expect(changes).toEqual(['no', 'yes']);
  });

  it('listens in the asked language and learns whether that works', async () => {
    const answers = { 'en-US': { text: 'where is the pump' }, 'ru-RU': { error: 'language-not-supported' } };
    let changes = 0;
    const win = browser({ heard: (lang) => answers[lang] });
    const p = webProvider(win, { onChange: () => { changes += 1; } });
    expect(await p.listen('en')).toBe('where is the pump');
    await expect(p.listen('ru')).rejects.toThrow('language-not-supported');
    expect(win.asked).toEqual(['en-US', 'ru-RU']);
    expect([p.status().en.listen, p.status().ru.listen, p.canListen('en'), p.canListen('ru')]).toEqual(['yes', 'no', true, false]);
    expect(changes).toBe(2);
  });

  it('closes both languages when the service is not allowed, and neither when only the microphone was refused', async () => {
    const closed = webProvider(browser({ heard: () => ({ error: 'service-not-allowed' }) }));
    await expect(closed.listen('en')).rejects.toThrow('service-not-allowed');
    expect([closed.canListen('en'), closed.canListen('ru')]).toEqual([false, false]);
    const refused = webProvider(browser({ heard: () => ({ error: 'not-allowed' }) }));
    await expect(refused.listen('en')).rejects.toThrow('not-allowed');
    expect(refused.status().en.listen).toBe('unknown');
  });

  it('treats silence and a stop as nothing heard', async () => {
    expect(await webProvider(browser({ heard: () => ({ error: 'no-speech' }) })).listen('en')).toBe('');
    const p = webProvider(browser({ heard: () => ({ pending: true }) }));
    const heard = p.listen('en');
    p.stop();
    expect(await heard).toBe('');
    expect(await webProvider(browser({ rec: false })).listen('en')).toBe('');
  });

  it('a new text stops the old one', async () => {
    const win = browser({ voices: [EN] });
    win.hold = true;
    const p = webProvider(win);
    const first = p.speak('A long story. '.repeat(30), 'en');
    win.hold = false;
    expect(await p.speak('Mast.', 'en')).toBe(true);
    expect(await first).toBe(false);
    expect(win.said.map((x) => x[2]).filter((x) => x.startsWith('A long')).length).toBe(1);
  });
});

describe('voice: Android plugin', () => {
  const plugin = (info, calls = []) => ({ calls, available: async () => info, speak: async (o) => { calls.push(['speak', o]); }, stop: async () => {}, listen: async (o) => { calls.push(['listen', o]); return { text: 'насос' }; } });

  it('reports each language as the device does', async () => {
    const status = async (info) => (await androidProvider(plugin(info))).status();
    expect(await status({ tts: { en: true, ru: false }, stt: true, languages: ['en-US', 'de-DE'] })).toEqual({ en: { speak: 'yes', listen: 'yes' }, ru: { speak: 'no', listen: 'no' } });
    expect(await status({ tts: { en: true, ru: true }, stt: true })).toEqual({ en: { speak: 'yes', listen: 'unknown' }, ru: { speak: 'yes', listen: 'unknown' } });
    expect(await status({ stt: false })).toEqual(silentProvider.status());
  });

  it('passes the language to the engines', async () => {
    const p = plugin({ tts: { en: false, ru: true }, stt: true });
    let changes = 0;
    const a = await androidProvider(p, { onChange: () => { changes += 1; } });
    expect(await a.speak('Mast.', 'en')).toBe(false);
    expect(await a.speak('Насос № 2', 'ru')).toBe(true);
    expect(await a.listen('ru')).toBe('насос');
    expect(p.calls).toEqual([['speak', { text: 'Насос номер 2', lang: 'ru', rate: SPEEDS.normal }], ['listen', { prompt: 'Спросите об оборудовании', lang: 'ru' }]]);
    expect([a.status().ru.listen, changes]).toEqual(['yes', 1]);
  });
});

describe('voice: the layer the application uses', () => {
  it('speaks and listens in the language of the application', async () => {
    const win = browser({ voices: [EN, RU] });
    const v = await started(win);
    expect([v.provider, v.lang, v.voiceLang, v.canSpeak(), v.canListen(), v.enabled]).toEqual(['web', 'en', 'auto', true, true, false]);
    v.narrate('Not switched on.');
    expect(win.said).toEqual([]);
    expect(v.setEnabled(true)).toBe(true);
    v.narrate('Mast.');
    await v.listen();
    setLang('ru', { persist: false });
    v.narrate('Вышка.');
    await v.listen();
    expect(win.said.map((x) => x[0] + ' ' + x[2])).toEqual(['en Mast.', 'ru Вышка.']);
    expect(win.asked).toEqual(['en-US', 'ru-RU']);
    expect(v.setEnabled(false)).toBe(false);
  });

  it('is off while the selected language has no voice, and returns with it', async () => {
    let changes = 0;
    const win = browser({ voices: [EN] });
    const v = await started(win, { onChange: () => { changes += 1; } });
    v.setEnabled(true);
    const before = [changes, win.cancelled];
    setLang('ru', { persist: false });
    expect([v.canSpeak(), v.enabled, await v.say('Вышка.')]).toEqual([false, false, false]);
    expect(changes).toBeGreaterThan(before[0]);
    expect(win.cancelled).toBeGreaterThan(before[1]); // the old sentence does not run on
    expect(v.setEnabled(true)).toBe(false);
    setLang('en', { persist: false });
    expect(v.setEnabled(true)).toBe(true);
    setLang('ru', { persist: false });
    setLang('en', { persist: false });
    expect(v.enabled).toBe(true);
  });

  it('keeps a separate voice language and remembers it', async () => {
    const box = {};
    vi.stubGlobal('localStorage', { getItem: (k) => box[k] ?? null, setItem: (k, x) => { box[k] = x; } });
    const win = browser({ voices: [EN, RU] });
    const v = await started(win);
    expect(v.setVoiceLang('ru')).toBe(true);
    expect(v.setVoiceLang('de')).toBe(false);
    expect([v.lang, v.voiceLang, box[VOICE_LANG_KEY]]).toEqual(['ru', 'ru', 'ru']);
    await v.listen();
    expect(win.asked).toEqual(['ru-RU']);
    await v.say((lang) => (lang === 'ru' ? 'Вышка.' : 'Mast.'));
    await v.say('Mast.'); // a ready text is read by a voice of its own language
    expect(win.said.map((x) => x[0] + ' ' + x[2])).toEqual(['ru Вышка.', 'en Mast.']);
    expect((await started(win)).voiceLang).toBe('ru');
    v.setVoiceLang('auto');
    expect([v.lang, box[VOICE_LANG_KEY]]).toEqual(['en', 'auto']);
    box[VOICE_LANG_KEY] = 'xx';
    expect((await started(win)).voiceLang).toBe('auto');
  });

  it('reads at the chosen speed and remembers it', async () => {
    const box = {};
    vi.stubGlobal('localStorage', { getItem: (k) => box[k] ?? null, setItem: (k, x) => { box[k] = x; } });
    const win = browser({ voices: [EN] }), rates = [];
    const speak = win.speechSynthesis.speak;
    win.speechSynthesis.speak = (u) => { rates.push(u.rate); speak(u); };
    const v = await started(win);
    await v.say('Mast.');
    expect([v.speed, v.setSpeed('slow'), v.setSpeed('very fast'), v.speed, box[VOICE_SPEED_KEY]]).toEqual(['normal', true, false, 'slow', 'slow']);
    await v.say('Mast.');
    v.setSpeed('fast');
    await v.say('Mast.');
    expect(rates).toEqual([SPEEDS.normal, SPEEDS.slow, SPEEDS.fast]);
    expect(SPEEDS.slow).toBeLessThan(SPEEDS.normal);
    expect((await started(win)).speed).toBe('fast');
    box[VOICE_SPEED_KEY] = 'xx';
    expect((await started(win)).speed).toBe('normal');
  });

  it('knows whether something is being read and what was to be read last, also while it is off', async () => {
    const seen = [], win = browser({ voices: [EN, RU] });
    const v = await started(win, { onSpeaking: (on) => seen.push(on) });
    v.narrate('Mast.');
    expect([v.last, v.speaking, win.said.length]).toEqual(['Mast.', false, 0]);
    v.setEnabled(true);
    win.hold = true;
    v.narrate('Bit.');
    expect([v.last, v.speaking]).toEqual(['Bit.', true]);
    v.narrate('Pump.'); // the new sentence takes over: no gap that would show as silence
    await null;
    expect([v.speaking, seen]).toEqual([true, [true]]);
    v.stop();
    expect([v.speaking, v.last, seen]).toEqual([false, 'Pump.', [true, false]]);
    // the microphone never hears the own voice, and a new language has nothing to repeat yet
    v.say('Bit.');
    const heard = v.listen();
    expect(v.speaking).toBe(false);
    await heard;
    setLang('ru', { persist: false });
    expect(v.last).toBe(null);
  });

  it('survives without speech and without storage', async () => {
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } });
    const v = createVoice({ win: browser({ synth: false, rec: false }) });
    expect(v.status().en).toEqual({ speak: 'unknown', listen: 'unknown' });
    await v.ready;
    expect(v.status()).toEqual(silentProvider.status());
    expect([v.setEnabled(true), v.setVoiceLang('ru'), v.voiceLang, v.setSpeed('slow'), await v.say('x'), await v.say(''), await v.listen()]).toEqual([false, true, 'ru', true, false, false, '']);
    v.narrate('x');
    v.stop();
  });

  it('has a sentence for every state in every language', () => {
    const seen = new Set();
    for (const { id } of LANGS) {
      setLang(id, { persist: false });
      for (const about of LANGS) for (const state of ['yes', 'no', 'unknown']) {
        const s = statusText({ [about.id]: { speak: state, listen: state } }, about.id);
        for (const text of [s.speak, s.listen]) { expect(text).toMatch(/^[A-ZА-Я][^{}]+\.$/); expect(text).not.toMatch(/voice\./); expect(textLang(text)).toBe(id); seen.add(text); }
      }
    }
    expect(seen.size).toBe(24);
  });
});
