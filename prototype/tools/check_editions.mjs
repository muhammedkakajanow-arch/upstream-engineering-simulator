// Builds both editions and proves that the normal one has nothing of the optional game (ROADMAP,
// section OUTBREAK, D1), and says how much the game adds to the other one.
//   node tools/check_editions.mjs [folder for the two builds]
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { gzipSync } from 'node:zlib';

const LIMIT = 1.5e6; // bytes that episode 1 may add to the application (approved proposal, 25 Dec 2026)
const out = process.argv[2] || mkdtempSync(join(tmpdir(), 'use-editions-'));
const build = (name, ...args) => { execFileSync('npx', ['vite', 'build', '--outDir', join(out, name), '--emptyOutDir', '--logLevel', 'error', ...args], { stdio: 'inherit', shell: process.platform === 'win32' }); return join(out, name); };
const list = (dir) => readdirSync(dir, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => join(f.parentPath || f.path, f.name));
const plain = build('normal'), game = build('outbreak', '--mode', 'outbreak');
let bad = 0;
const ok = (name, pass, note = '') => { if (!pass) bad += 1; console.log((pass ? 'ok   ' : 'FAIL ') + name + (note ? '  [' + note + ']' : '')); };
const MARKS = /outbreak|use-outbreak-content|dlc\//i;
const found = (dir) => list(dir).filter((f) => MARKS.test(relative(dir, f)) || (/\.(js|css|html|json)$/.test(f) && MARKS.test(readFileSync(f, 'utf8')))).map((f) => relative(dir, f));
ok('the normal build has no file and no word of the game', found(plain).length === 0, found(plain).join(', '));
ok('the other edition has it (so the search works)', found(game).length > 0, found(game).join(', '));
const size = (dir, zip) => list(dir).reduce((s, f) => s + (zip ? gzipSync(readFileSync(f)).length : statSync(f).size), 0);
const more = size(game) - size(plain), packed = size(game, true) - size(plain, true);
ok('the game adds less than ' + LIMIT / 1e6 + ' MB', more < LIMIT, `${(more / 1000).toFixed(1)} kB, compressed ${(packed / 1000).toFixed(1)} kB; normal build ${(size(plain) / 1e6).toFixed(2)} MB`);
const assets = (dir) => list(join(dir, 'assets3d')).map((f) => relative(dir, f)).sort().join();
ok('both have the same models and pictures of the simulator', assets(plain) === assets(game));
process.exit(bad ? 1 : 0);
