import { describe, it, expect, afterEach, vi } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { glossaryMd } from '../tools/glossary_md.mjs';
import { LOCALES } from '../src/i18n/locales/index.js';
import { LANGS, DEFAULT_LANG, STORAGE_KEY, bindText, getLang, missing, onLang, perLang, raw, setLang, t, tn, fill } from '../src/i18n/i18n.js';

const dir = fileURLToPath(new URL('../src/i18n/locales/', import.meta.url));
const leaves = (v, at = '', out = new Map()) => {
  if (v !== null && typeof v === 'object') for (const [k, x] of Object.entries(v)) leaves(x, at ? at + '.' + k : k, out);
  else out.set(at, v);
  return out;
};
const PLURAL = new Set(['one', 'few', 'many', 'other', 'zero', 'two']);
const isPlural = (v) => v && typeof v === 'object' && !Array.isArray(v) && 'other' in v && Object.keys(v).every((k) => PLURAL.has(k));
// plural entries differ in their categories by design; search words differ in number by nature
const skeleton = (v, at = '', out = []) => {
  if (Array.isArray(v) && /(^|\.)(synonyms|words)$/.test(at)) out.push(at + '[]');
  else if (isPlural(v)) out.push(at + '#');
  else if (v !== null && typeof v === 'object') for (const [k, x] of Object.entries(v)) skeleton(x, at ? at + '.' + k : k, out);
  else out.push(at);
  return out;
};
const marks = (s) => (String(s).match(/\{\w+\}/g) || []).sort().join();

afterEach(() => { setLang(DEFAULT_LANG, { persist: false }); vi.unstubAllGlobals(); });

describe('locale files', () => {
  it('are all registered', () => {
    for (const { id } of LANGS) expect(Object.keys(LOCALES[id]).sort()).toEqual(readdirSync(dir + id).map((f) => f.replace('.json', '')).sort());
  });
  it('have the same keys in every language', () => {
    for (const { id } of LANGS) for (const ns of Object.keys(LOCALES[DEFAULT_LANG])) expect(skeleton(LOCALES[id][ns]).sort(), id + '/' + ns).toEqual(skeleton(LOCALES[DEFAULT_LANG][ns]).sort());
  });
  it('contain no empty text and the same placeholders', () => {
    const base = leaves(LOCALES[DEFAULT_LANG]);
    for (const { id } of LANGS) for (const [k, v] of leaves(LOCALES[id])) {
      expect(typeof v === 'string' && v.trim().length > 0, id + ':' + k).toBe(true);
      const e = base.get(k);
      if (e !== undefined && !/synonyms|words/.test(k)) expect(marks(v), id + ':' + k).toBe(marks(e));
    }
  });
  it('English has no Cyrillic letters, Russian texts are Russian', () => {
    const latinOnly = [];
    for (const [k, v] of leaves(LOCALES.en)) expect(/[А-Яа-яЁё]/.test(v), 'en:' + k + ' ' + v).toBe(false);
    for (const [k, v] of leaves(LOCALES.ru)) if (/[A-Za-z]{4,}/.test(v) && !/[А-Яа-яЁё]/.test(v)) latinOnly.push(k);
    expect(latinOnly.filter((k) => !/synonyms|words/.test(k) && k !== 'boot.title')).toEqual([]);
  });
});

describe('program files', () => {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const walk = (d) => readdirSync(root + d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(d + e.name + '/') : /\.js$/.test(e.name) ? [d + e.name] : []));
  const files = [...walk('src/'), 'index.html'].filter((f) => !f.startsWith('src/i18n/'));
  // language rules (word endings, search aliases, letter classes) are data about a language, not texts for the screen
  const RULES = new Set(['src/learn/search.js', 'src/learn/assistant/ru.js', 'src/learn/assistant/en.js', 'src/learn/assistant.js', 'src/learn/hotspots.js', 'src/learn/speakable.js', 'src/voice/voice.js', 'src/learn/findGame.js']);
  const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"])\/\/.*$/gm, '$1').replace(/<!--[\s\S]*?-->/g, '');
  it('contain no Russian text for the screen', () => {
    for (const f of files) if (!RULES.has(f)) expect(strip(readFileSync(root + f, 'utf8')).match(/[А-Яа-яЁё][^\n]{0,40}/), f).toBeNull();
  });
  it('ask only for keys that exist', () => {
    const asked = new Map();
    for (const f of files) {
      const s = readFileSync(root + f, 'utf8');
      for (const m of s.matchAll(/data-t(?:-label|-title|-placeholder)?="([\w.-]+)"/g)) asked.set(m[1], f);
      for (const m of s.matchAll(/(?<![\w.])t\('([a-z]\w*(?:\.[\w-]*\w)+)'/g)) asked.set(m[1], f);
      for (const m of s.matchAll(/(?<![\w.])ui\('([\w.]*\w)'/g)) asked.set('ui.' + m[1], f);
    }
    expect(asked.size).toBeGreaterThan(120);
    for (const [k, f] of asked) for (const { id } of LANGS) expect(typeof raw(k, id), f + ' ' + id + ':' + k).toBe('string');
  });
  it('the page names its texts by key: no sentence is written into index.html', () => {
    const body = strip(readFileSync(root + 'index.html', 'utf8')).replace(/<(style|script)[\s\S]*?<\/\1>/g, '').split('<body')[1];
    const words = body.replace(/<[^>]*>/g, '\n').split('\n').map((x) => x.trim()).filter((x) => /[A-Za-z]{3,}/.test(x));
    expect(words.filter((x) => !['Upstream Engineering Simulator', 'Land drilling rig', 'YAZ', 'Energy', 'data-step="home">'].includes(x))).toEqual([]);
  });
});

describe('language switching', () => {
  it('starts in English and switches at once', () => {
    expect(getLang()).toBe('en');
    const seen = [];
    const stop = onLang((l) => seen.push(l));
    expect(t('boot.retry')).toBe(LOCALES.en.boot.retry);
    expect(setLang('ru')).toBe(true);
    expect(t('boot.retry')).toBe(LOCALES.ru.boot.retry);
    expect(setLang('de')).toBe(false);
    setLang('ru');
    stop();
    setLang('en');
    expect(seen).toEqual(['ru']);
  });
  it('remembers the choice and survives without storage', async () => {
    const box = {};
    vi.stubGlobal('localStorage', { getItem: (k) => box[k] ?? null, setItem: (k, v) => { box[k] = v; } });
    setLang('ru');
    expect(box[STORAGE_KEY]).toBe('ru');
    vi.resetModules();
    expect((await import('../src/i18n/i18n.js')).getLang()).toBe('ru');
    box[STORAGE_KEY] = 'xx';
    vi.resetModules();
    expect((await import('../src/i18n/i18n.js')).getLang()).toBe('en');
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } });
    vi.resetModules();
    const m = await import('../src/i18n/i18n.js');
    expect(m.getLang()).toBe('en');
    expect(m.setLang('ru')).toBe(true);
  });
  it('binds live texts to data and rebuilds caches per language', () => {
    const o = bindText({ id: 'x' }, 'boot', ['retry', 'nothing']);
    const c = perLang((l) => l + t('boot.retry', null, l));
    expect([o.retry, o.nothing, c()]).toEqual([LOCALES.en.boot.retry, undefined, 'en' + LOCALES.en.boot.retry]);
    setLang('ru');
    expect([o.retry, c()]).toEqual([LOCALES.ru.boot.retry, 'ru' + LOCALES.ru.boot.retry]);
  });
  it('fills placeholders, chooses plural forms and records unknown keys', () => {
    expect(fill('{a} of {b} {c}', { a: 1, b: 2 })).toBe('1 of 2 {c}');
    LOCALES.en.zz = { n: { one: '{n} point', other: '{n} points' } };
    LOCALES.ru.zz = { n: { one: '{n} очко', few: '{n} очка', many: '{n} очков', other: '{n} очка' } };
    expect([1, 2, 5].map((n) => tn('zz.n', n))).toEqual(['1 point', '2 points', '5 points']);
    expect([1, 2, 5, 21].map((n) => tn('zz.n', n, null, 'ru'))).toEqual(['1 очко', '2 очка', '5 очков', '21 очко']);
    delete LOCALES.en.zz; delete LOCALES.ru.zz;
    missing.clear();
    expect(t('boot.nope')).toBe('boot.nope');
    expect([...missing]).toEqual(['en:boot.nope']);
    missing.clear();
    expect(raw('boot.stage').app).toBe(LOCALES.en.boot.stage.app);
  });
});

describe('glossary', () => {
  it('is printed in the documentation', () => { expect(readFileSync(new URL('../docs/GLOSSARY.md', import.meta.url), 'utf8')).toBe(glossaryMd()); });
  const g = JSON.parse(readFileSync(new URL('../src/i18n/glossary.json', import.meta.url), 'utf8'));
  it('has unique ids and both languages', () => {
    expect(new Set(g.terms.map((x) => x.id)).size).toBe(g.terms.length);
    for (const x of g.terms) { expect(x.en, x.id).toMatch(/^[A-Za-z]/); expect(x.ru, x.id).toMatch(/^[А-Яа-яЁё]/); }
  });
});
