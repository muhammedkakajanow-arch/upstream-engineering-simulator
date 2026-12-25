// The packed data files of the game as the game gets them (host.js, unpack).
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';

/** The texts of a pack as index.js makes them. */
export const textsOf = (p) => Object.fromEntries(['en', 'ru'].map((l) => [l, p.words(Object.fromEntries(p.WORDS.map((k) => [k, JSON.parse(readFileSync(new URL(`../locales/${l}/${k}.json`, import.meta.url), 'utf8'))])))]));
export const unpacked = (name) => { const b = inflateSync(readFileSync(new URL('../assets/' + name, import.meta.url))); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
