// The helper as a small window over the picture (ROADMAP 1h.8): ask by voice or by typing, read the answer, hear it, and
// see what can be asked. It stands beside a lesson without ending it. The microphone is open only after a tap on its
// button, for one question. Everything said is also written here.
import { h, icon } from '../ui/dom.js';
import { getLang, onLang, raw, t } from '../i18n/i18n.js';
import { getEnvironment } from '../core/environments.js';
import { QUESTIONS } from '../learn/questions.js';
import { statusText } from '../voice/voice.js';

const words = (key, p) => t('ui.talk.' + key, p);
const DONE_AFTER = 4200; // ms: "Showing: shale shaker." needs no longer

/** Reads aloud, or stops: the same button in the window, on a card and in the lines of a lesson on foot. */
export function readButton(voice, read, cls = 'round') {
  const b = h('button', { type: 'button', class: cls + ' read', data: { read: '1' }, onclick: () => (voice.speaking ? voice.stop() : read()) }, icon('sound'), icon('stop'));
  b.setAttribute('aria-label', words('read'));
  return b;
}

/**
 * ask(text, { aloud }) → the result of parseRequest after it was carried out; hints() → phrases that fit now;
 * read(): reads the present text; onToggle(open).
 */
export function createTalk({ el, voice, ask, hints, read, onToggle = () => {} }) {
  let mode = 'ask', said = '', result = null, listening = false, timer = 0, token = 0, focus = false;
  const open = () => !el.hidden;
  const round = (name, label, onclick, props = {}) => h('button', { type: 'button', class: 'round', 'aria-label': label, onclick, ...props }, icon(name));
  const chip = (text) => h('button', { type: 'button', class: 'chip', onclick: () => put(text) }, text);

  function put(text, aloud = false) {
    clearTimeout(timer);
    mode = 'ask';
    said = text;
    result = ask(text, { aloud });
    if (!open()) return result; // the request led to a place without the window
    draw();
    if (result && result.brief) timer = setTimeout(close, DONE_AFTER);
    return result;
  }
  async function listen() {
    clearTimeout(timer);
    if (listening) { voice.stop(); return; }
    const mine = ++token, note = (reply) => { result = { reply }; };
    listening = true; mode = 'ask'; said = ''; result = null;
    draw();
    let heard = '';
    try { heard = await voice.listen(); if (mine === token && !heard) note(t('ui.ask.silence')); } catch (e) { if (mine === token) note(t(/not-allowed/.test(String(e)) ? 'ui.ask.denied' : 'ui.ask.unavailable')); }
    if (mine !== token) return; // closed meanwhile
    listening = false;
    if (heard) put(heard, true); else draw();
  }
  function show() {
    if (!open()) { el.hidden = false; onToggle(true); }
    clearTimeout(timer);
    draw();
  }
  function close() {
    clearTimeout(timer);
    if (!open()) return;
    token += 1;
    if (listening) { listening = false; voice.stop(); }
    el.hidden = true;
    mode = 'ask'; said = ''; result = null;
    onToggle(false);
  }

  function draw() {
    const lang = voice.voiceLang === 'auto' ? getLang() : voice.voiceLang, st = statusText(voice.status(), lang), hears = voice.canListen(), speaks = voice.canSpeak();
    const input = h('input', { type: 'text', id: 'talkInput', autocomplete: 'off', enterkeyhint: 'send', placeholder: words('placeholder'), 'aria-label': t('ui.ask.label'), onfocus: () => { focus = true; clearTimeout(timer); }, onblur: () => { focus = false; } });
    const mic = hears ? round(listening ? 'stop' : 'mic', t(listening ? 'ui.talk.cancel' : 'ui.ask.mic'), listen, { 'data-mic': '1', 'aria-pressed': String(listening) }) : null;
    const line = h('form', { class: 'ask', onsubmit: (e) => { e.preventDefault(); const v = input.value.trim(); if (v) put(v); } }, input, mic, h('button', { type: 'submit', class: 'round', 'aria-label': t('ui.ask.find') }, icon('next')));
    const parts = mode === 'list' ? everything() : [
      said ? h('p', { class: 'talk-q' }, words('said', { text: said })) : null,
      h('p', { class: 'talk-a', role: 'status' }, listening ? t('ui.ask.listening') : result ? result.reply : words('hello')),
      listening ? null : h('div', { class: 'chips' }, (result && result.suggestions && result.suggestions.length ? result.suggestions : hints()).map(chip))];
    el.replaceChildren(
      h('header', {}, h('p', { class: 'kicker' }, words('title')),
        speaks ? h('button', { type: 'button', class: 'talk-v', 'aria-pressed': String(voice.enabled), onclick: () => { voice.setEnabled(!voice.enabled); draw(); } }, icon(voice.enabled ? 'sound' : 'mute'), h('span', {}, t(voice.enabled ? 'ui.talk.voiceOn' : 'ui.talk.voiceOff'))) : null,
        round('close', t('ui.close'), close)),
      h('div', { class: 'talk-body' }, ...parts.flat().filter(Boolean)), line,
      h('footer', {}, speaks ? readButton(voice, read) : null, h('button', { type: 'button', class: 'act', data: { list: '1' }, onclick: () => { clearTimeout(timer); mode = mode === 'list' ? 'ask' : 'list'; draw(); } }, icon(mode === 'list' ? 'prev' : 'hint'), h('span', {}, words(mode === 'list' ? 'back' : 'list')))),
      mode === 'list' ? '' : h('p', { class: 'note' }, (hears ? t('ui.ask.noteMic') : st.listen) + (speaks ? '' : ' ' + st.speak)) || '');
    el.classList.toggle('listens', listening);
    el.classList.toggle('asked', Boolean(result) || listening);
  }
  /** Everything that can be said, ready to tap. */
  function everything() {
    const at = getEnvironment() === 'offshore' ? 'sea' : 'land', all = raw('assistant.commands');
    return [...Object.values(all).map((g) => [h('h3', {}, g.title), h('div', { class: 'chips' }, g[at].map(chip))]).flat(),
      h('h3', {}, words('questions')), h('div', { class: 'chips' }, Object.keys(QUESTIONS).map((id) => chip(t(`assistant.answers.${id}.ask`)))), h('p', { class: 'note' }, words('about'))];
  }
  onLang(() => { said = ''; result = null; if (open()) draw(); });
  return {
    show, close, listen, put, list() { mode = 'list'; draw(); },
    get open() { return open(); }, get listening() { return listening; }, get typing() { return focus; },
    toggle() { if (open()) close(); else show(); },
    /** The voices or the microphone became known. */
    refresh() { if (open() && !focus && !listening) draw(); },
  };
}
