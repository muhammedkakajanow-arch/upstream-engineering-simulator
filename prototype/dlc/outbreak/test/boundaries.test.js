// The borders between the game and the simulator (docs/SYNC.md).
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const root = new URL('../', import.meta.url).pathname;
const code = readdirSync(root, { recursive: true }).map(String).filter((f) => /\.js$/.test(f) && !/^test\/|config\.js$/.test(f));
const read = (f) => readFileSync(root + f, 'utf8');
const imports = (f) => [...read(f).matchAll(/(?:from|import)\s*\(?\s*'([^']+)'/g)].map((m) => m[1]);

describe('borders of the game', () => {
  it('only host.js imports files of the simulator', () => {
    expect(code.filter((f) => f !== 'host.js' && imports(f).some((i) => /src\/|\.\.\/\.\.\/\.\./.test(i)))).toEqual([]);
    expect(imports('host.js').every((i) => i === 'three' || i.startsWith('../../src/'))).toBe(true);
  });
  it('the rules know neither the picture nor the page', () => {
    for (const f of code.filter((x) => x.startsWith('engine/'))) {
      expect([f, imports(f).filter((i) => !i.startsWith('./'))]).toEqual([f, []]);
      expect([f, /\b(document|window|localStorage|THREE|Math\.random|Date\.now|performance)\b/.test(read(f))]).toEqual([f, false]);
    }
  });
  it('the movement of the figures is pure too: only the mesh of a person knows three.js', () => {
    for (const f of code.filter((x) => x.startsWith('people/') && x !== 'people/model.js')) {
      expect([f, imports(f).filter((i) => !i.startsWith('./'))]).toEqual([f, []]);
      expect([f, /\b(document|window|localStorage|THREE|Math\.random|Date\.now|performance)\b/.test(read(f))]).toEqual([f, false]);
    }
  });
  it('the parts and rooms of the place are plain data: later levels and the light tool use them without a screen', () => {
    for (const f of code.filter((x) => x.startsWith('place/'))) {
      expect([f, imports(f).filter((i) => !i.startsWith('./'))]).toEqual([f, []]);
      expect([f, /\b(document|window\.|localStorage|THREE|Math\.random|Date\.now|performance\b)/.test(read(f))]).toEqual([f, false]);
    }
  });
  it('what is heard follows from the state alone: only sound/index.js knows Web Audio', () => {
    for (const f of code.filter((x) => x.startsWith('sound/') && x !== 'sound/index.js')) {
      expect([f, imports(f).filter((i) => !/^\.\/|^\.\.\/engine\//.test(i))]).toEqual([f, []]);
      expect([f, /\b(document|window|AudioContext|localStorage|THREE|Math\.random|Date\.now|performance)\b/.test(read(f))]).toEqual([f, false]);
    }
  });
  it('saves go through the store of the add-on, nothing reaches the training progress', () => {
    expect(code.filter((f) => /localStorage|sessionStorage|indexedDB/.test(read(f)))).toEqual([]);
  });
  it('every part of the simulator named in UPSTREAM.json is there, and host.js uses no other', () => {
    const named = Object.keys(JSON.parse(read('UPSTREAM.json')).uses).filter((k) => /[/]/.test(k));
    for (const k of named) expect(existsSync(new URL('../../../' + k, import.meta.url)), k).toBe(true);
    for (const [, k] of read('host.js').matchAll(/from '\.\.\/\.\.\/([^']+)'/g)) expect(named).toContain(k);
  });
  it('nothing is fetched from the internet', () => {
    expect(code.filter((f) => /https?:\/\//.test(read(f)))).toEqual([]);
  });
  it('both languages have the same keys', () => {
    const keys = (v, p = '') => (v && typeof v === 'object' ? Object.entries(v).flatMap(([k, x]) => keys(x, p + '.' + k)) : [p]);
    for (const f of readdirSync(root + 'locales/en')) expect([f, keys(JSON.parse(read('locales/ru/' + f)))]).toEqual([f, keys(JSON.parse(read('locales/en/' + f)))]);
    expect(readdirSync(root + 'locales/ru')).toEqual(readdirSync(root + 'locales/en'));
  });
});
