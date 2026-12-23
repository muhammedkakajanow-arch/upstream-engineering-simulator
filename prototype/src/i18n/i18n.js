// Central localisation (ROADMAP 1e.2). English is the default, Russian is the alternative.
// Pure logic without DOM access, usable in tests and in every module.
//
// Texts live only in src/i18n/locales/<lang>/<namespace>.json; both languages have the same keys
// (test/i18n.test.js). Code refers to them by key:
//   t('ui.menu')                     one text, with {name} placeholders filled from params
//   tn('ui.points', 3)               plural forms { one, few, many, other }
//   raw('catalogue.hs-bit.parts')    lists and objects
//   bindText(obj, base, ['title'])   obj.title becomes a live property: always the current language
// setLang() switches at once; listeners of onLang() redraw what is on the screen.
import { LOCALES } from './locales/index.js';

export const LANGS = [
  { id: 'en', short: 'EN', name: 'English', bcp47: 'en-US' },
  { id: 'ru', short: 'RU', name: 'Русский', bcp47: 'ru-RU' },
];
export const DEFAULT_LANG = 'en';
export const STORAGE_KEY = 'use.lang';

const known = (id) => LANGS.some((l) => l.id === id);
const listeners = new Set();
/** Keys asked for and not found; the tests and the browser check expect it to stay empty. */
export const missing = new Set();

function stored() {
  try { const v = globalThis.localStorage && globalThis.localStorage.getItem(STORAGE_KEY); return known(v) ? v : null; } catch (e) { return null; }
}
let lang = stored() || DEFAULT_LANG;

export const getLang = () => lang;
export const langInfo = (id = lang) => LANGS.find((l) => l.id === id);

/** Switches the language and remembers it. Returns false for an unknown language. */
export function setLang(id, { persist = true } = {}) {
  if (!known(id)) return false;
  if (persist) try { globalThis.localStorage.setItem(STORAGE_KEY, id); } catch (e) { /* private window: the choice lasts for this visit */ }
  if (id === lang) return true;
  lang = id;
  for (const fn of [...listeners]) fn(id);
  return true;
}
/** fn(lang) after every change; returns the function that stops listening. */
export function onLang(fn) { listeners.add(fn); return () => listeners.delete(fn); }

function find(id, key) {
  const dot = key.indexOf('.');
  let v = LOCALES[id][dot < 0 ? key : key.slice(0, dot)];
  if (dot < 0 || v === undefined) return v;
  for (const p of key.slice(dot + 1).split('.')) { if (v === null || typeof v !== 'object') return undefined; v = v[p]; }
  return v;
}

/** The value behind a key in the given language: text, list or object. undefined when absent in both languages. */
export function raw(key, id = lang) {
  const v = find(id, key);
  if (v !== undefined) return v;
  missing.add(id + ':' + key);
  return id === DEFAULT_LANG ? undefined : find(DEFAULT_LANG, key);
}
export const has = (key, id = lang) => find(id, key) !== undefined;

export const fill = (text, params) => (params ? text.replace(/\{(\w+)\}/g, (m, k) => (params[k] === undefined ? m : String(params[k]))) : text);

export function t(key, params, id = lang) {
  const v = raw(key, id);
  return typeof v === 'string' ? fill(v, params) : key;
}

/** Text with a counted noun; the entry is an object with the plural categories of the language. */
export function tn(key, n, params, id = lang) {
  const forms = raw(key, id);
  if (!forms || typeof forms !== 'object') return key;
  const f = forms[new Intl.PluralRules(langInfo(id).bcp47).select(n)] || forms.other;
  return fill(f, { n, ...params });
}

/**
 * Gives `obj` live text properties read from `base.<field>`. Fields absent in the locale file stay
 * undefined, so optional texts keep working with `item.say || item.title`.
 */
export function bindText(obj, base, fields) {
  for (const f of fields) Object.defineProperty(obj, f, { enumerable: true, configurable: true, get: () => find(lang, base + '.' + f) ?? find(DEFAULT_LANG, base + '.' + f) });
  return obj;
}

/** A value computed once per language, for example a search index. */
export function perLang(make) {
  const cache = new Map();
  return (id = lang) => { if (!cache.has(id)) cache.set(id, make(id)); return cache.get(id); };
}
