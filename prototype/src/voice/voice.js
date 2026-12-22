// Voice layer (ROADMAP 1d.6): one small interface over interchangeable free providers.
//   speak(text) -> Promise<boolean>   stop()   canSpeak() -> boolean
//   listen()    -> Promise<string>    canListen() -> boolean
// Providers: the Android system engines through the in-app plugin UesVoice, the browser's Web
// Speech API, and silence. No paid service and no key. Everything works without sound: text is
// always on the screen, and speech never blocks a step.
import { registerPlugin, Capacitor } from '@capacitor/core';

const LANG = 'ru-RU';

/** Text prepared for speech: signs that engines read badly are replaced or dropped. */
export function speakable(text) {
  return String(text || '').replace(/[«»"]/g, '').replace(/№\s*/g, 'номер ').replace(/\s*[—–]\s*/g, ', ').replace(/\s+/g, ' ').replace(/ ,/g, ',').trim();
}

/** Long texts are cut at sentence ends: some engines stop after about 200 characters. */
export function splitForSpeech(text, max = 180) {
  const out = [];
  for (const s of speakable(text).match(/[^.!?]+[.!?]*/g) || []) {
    const t = s.trim();
    if (!t) continue;
    if (out.length && out[out.length - 1].length + t.length + 1 <= max) out[out.length - 1] += ' ' + t;
    else out.push(t);
  }
  return out;
}

export const silentProvider = { name: 'silent', canSpeak: () => false, canListen: () => false, speak: async () => false, stop() {}, listen: async () => '' };

export function webProvider(win = window) {
  const synth = win.speechSynthesis;
  const Rec = win.SpeechRecognition || win.webkitSpeechRecognition;
  let voice = null;
  let token = 0;
  let rec = null;
  const find = () => {
    const list = synth ? synth.getVoices() : [];
    voice = list.find((v) => v.lang === LANG && v.localService) || list.find((v) => /^ru/i.test(v.lang)) || null;
  };
  if (synth) { find(); if (synth.addEventListener) synth.addEventListener('voiceschanged', find); }
  return {
    name: 'web',
    canSpeak: () => Boolean(synth && voice),
    canListen: () => Boolean(Rec),
    async speak(text) {
      if (!synth || !voice) return false;
      const mine = ++token;
      synth.cancel();
      for (const part of splitForSpeech(text)) {
        if (mine !== token) return false;
        await new Promise((resolve) => {
          const u = new win.SpeechSynthesisUtterance(part);
          u.lang = LANG;
          u.voice = voice;
          u.rate = 0.98;
          u.onend = u.onerror = resolve;
          synth.speak(u);
        });
      }
      return mine === token;
    },
    stop() { token += 1; if (synth) synth.cancel(); if (rec) rec.abort(); },
    listen() {
      if (!Rec) return Promise.resolve('');
      return new Promise((resolve, reject) => {
        rec = new Rec();
        rec.lang = LANG;
        rec.interimResults = false;
        let text = '';
        rec.onresult = (e) => { text = e.results[0][0].transcript; };
        rec.onerror = (e) => reject(new Error(e.error || 'recognition failed'));
        rec.onend = () => { rec = null; resolve(text); };
        rec.start();
      });
    },
  };
}

export async function androidProvider(plugin) {
  const info = await plugin.available();
  return {
    name: 'android',
    canSpeak: () => Boolean(info.tts),
    canListen: () => Boolean(info.stt),
    async speak(text) { if (!info.tts) return false; await plugin.speak({ text: speakable(text) }); return true; },
    stop() { plugin.stop().catch(() => {}); },
    async listen() { const r = await plugin.listen({ prompt: 'Спросите об оборудовании' }); return r.text || ''; },
  };
}

/** Picks a provider; never throws. onChange runs when the provider becomes known. */
export function createVoice({ win = window, onChange = () => {} } = {}) {
  let provider = silentProvider;
  let enabled = false;
  const ready = (async () => {
    await null; // let the caller finish its own setup before onChange can run
    try {
      if (Capacitor.isNativePlatform()) provider = await androidProvider(registerPlugin('UesVoice'));
      else provider = webProvider(win);
    } catch (e) { provider = silentProvider; }
    onChange();
  })();
  if (win.speechSynthesis && win.speechSynthesis.addEventListener) win.speechSynthesis.addEventListener('voiceschanged', () => onChange());
  return {
    ready,
    get provider() { return provider.name; },
    get enabled() { return enabled; },
    canSpeak: () => provider.canSpeak(),
    canListen: () => provider.canListen(),
    setEnabled(on) { enabled = Boolean(on) && provider.canSpeak(); if (!enabled) provider.stop(); return enabled; },
    /** Narration: only when the learner switched the voice on. */
    narrate(text) { if (enabled && text) provider.speak(text).catch(() => {}); },
    /** One card on request, even while automatic narration is off. */
    say(text) { return provider.speak(text).catch(() => false); },
    stop() { provider.stop(); },
    listen: () => provider.listen(),
  };
}
