// The packed data files of the game as the game gets them (host.js, unpack).
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';

export const unpacked = (name) => { const b = inflateSync(readFileSync(new URL('../assets/' + name, import.meta.url))); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
