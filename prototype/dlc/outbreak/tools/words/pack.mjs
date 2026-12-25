// Packs the texts of the chapters (locales/*/*.json) for the game: node tools/words/pack.mjs   (run it after every change of a text)
// Both languages of one file go into assets/words_<name>.bin, small enough that a new chapter costs a third of its text.
// ui.json stays as it is: the start page needs it before anything has been fetched.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const root = new URL('../../', import.meta.url), read = (l, f) => JSON.parse(readFileSync(new URL(`locales/${l}/${f}`, root), 'utf8'));
const host = new URL('host.js', root);
let code = readFileSync(host, 'utf8');
for (const f of readdirSync(new URL('locales/en', root)).filter((x) => x !== 'ui.json')) {
  const id = `words_${f.replace('.json', '')}.bin`, data = deflateSync(Buffer.from(JSON.stringify({ en: read('en', f), ru: read('ru', f) })), { level: 9 });
  writeFileSync(new URL('assets/' + id, root), data);
  const line = new RegExp(`(id: '${id}'.*?bytes: )\\d+`);
  if (!line.test(code)) throw new Error(`${id} is not named in host.js`);
  code = code.replace(line, `$1${data.length}`);
  console.log(id, data.length);
}
writeFileSync(host, code);
