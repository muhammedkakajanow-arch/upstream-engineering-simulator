// Plays every sound, place and voice of an episode into memory and says how loud it is, all of it and the part a phone gives (above 300 Hz).
//   NODE_PATH=$(npm root -g) node dlc/outbreak/tools/sound/measure.cjs [folder for .wav files]      (in prototype/)
const { chromium } = require('playwright'), { buildSync } = require('esbuild'), { mkdirSync, writeFileSync } = require('node:fs');
const code = `
import { createSound } from './dlc/outbreak/sound/index.js';
import { createRecipes } from './dlc/outbreak/sound/recipes.js';
import { createScene } from './dlc/outbreak/sound/scene.js';
import * as SOUND from './dlc/outbreak/content/incident/sound.js';
import { EPISODE as EP } from './dlc/outbreak/content/incident/episode1.js';
import { createGame } from './dlc/outbreak/engine/game.js';
import en from './dlc/outbreak/locales/en/incident.json';
const H = { v: 1, pan: 0, cut: 16000 }, RATE = 44100;
const more = { step: { floor: 'plate', foot: 1 }, heavy: { drag: true, floor: 'vinyl' } };
const line = { dispatcher: en.say.dispatcher1, saar: en.talk.saar.hello, odell: en.talk.odell.hello, vild: en.talk.vild.stay, rand: en.talk.rand.knock, kool: en.talk.kool.hello };
const jobs = {};
for (const id of Object.keys(createRecipes({ hit() {}, chance: () => 0.5 }))) jobs[id] = [3, (s) => [[0.1, () => s.play(id, H, more[id] || true)]]];
for (const [id, who] of Object.entries(SOUND.VOICES)) jobs['voice ' + id] = [8, (s) => [[0.1, () => s.speak(line[id], who, who.by[0][0], H)]]];
for (const p of EP.spaces) for (const dark of p.zone === 'quarters' ? [false, true] : [false]) jobs['place ' + p.id + (dark ? ' without power' : '')] = [6, (s) => {
  const g = createGame(EP, null).state, y = p.zone === 'quarters' ? 7.03 : p.y ? p.y[0] + 0.03 : 7, air = createScene(EP, SOUND), list = [];
  Object.assign(g, { zone: p.zone, place: p.id, yaw: 0, at: [(p.x[0] + p.x[1]) / 2, y, (p.z[0] + p.z[1]) / 2] });
  for (const k of Object.keys(g.power)) g.power[k] = !dark;
  g.flags.dark = dark;
  for (let i = 0; i < 50; i++) list.push([i * 0.1 + 0.01, () => { const n = air.now(g, i * 0.1, 0.1); s.update(n, 0.1); for (const [id, e] of n.play) s.play(id, e); }]);
  return list;
}];
window.names = Object.keys(jobs);
window.render = async (name) => {
  const [seconds, make] = jobs[name], ctx = new OfflineAudioContext(2, RATE * seconds, RATE);
  ctx.close = () => Promise.resolve();
  const s = createSound({ AudioContext: function () { return ctx; } });
  s.start();
  for (const [t, f] of make(s)) ctx.suspend(t).then(() => { f(); ctx.resume(); });
  const b = await ctx.startRendering(), hp = new OfflineAudioContext(1, b.length, RATE), src = hp.createBufferSource(), f1 = hp.createBiquadFilter(), f2 = hp.createBiquadFilter();
  for (const f of [f1, f2]) { f.type = 'highpass'; f.frequency.value = 300; }
  src.buffer = b; src.connect(f1); f1.connect(f2); f2.connect(hp.destination); src.start();
  const high = (await hp.startRendering()).getChannelData(0), L = b.getChannelData(0), R = b.getChannelData(1), db = (v) => 20 * Math.log10(Math.max(v, 1e-6));
  const top = (x) => { let m = 0; for (let i = 0; i + 2205 < x.length; i += 2205) { let e = 0; for (let k = 0; k < 2205; k++) e += x[i + k] ** 2; m = Math.max(m, e); } return db(Math.sqrt(m / 2205)); };
  let peak = 0;
  const d = new Int16Array(L.length * 2), mono = new Float32Array(L.length);
  for (let i = 0; i < L.length; i++) { peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); mono[i] = (L[i] + R[i]) / 2; d[i * 2] = Math.max(-1, Math.min(1, L[i])) * 32767; d[i * 2 + 1] = Math.max(-1, Math.min(1, R[i])) * 32767; }
  let text = '';
  const u = new Uint8Array(d.buffer);
  for (let i = 0; i < u.length; i += 32768) text += String.fromCharCode(...u.subarray(i, i + 32768));
  return { peak: db(peak), all: top(mono), phone: top(high), pcm: btoa(text) };
};`;
(async () => {
  const js = buildSync({ stdin: { contents: code, resolveDir: process.cwd() }, bundle: true, write: false, format: 'iife', loader: { '.json': 'json' } }).outputFiles[0].text, out = process.argv[2];
  const b = await chromium.launch(), p = await b.newPage();
  p.on('pageerror', (e) => { console.error(e); process.exitCode = 1; });
  await p.setContent('<p>');
  await p.addScriptTag({ content: js });
  if (out) mkdirSync(out, { recursive: true });
  console.log('dB, loudest 1/20 s'.padEnd(36) + 'peak'.padStart(8) + 'all'.padStart(8) + 'phone'.padStart(8));
  let loud = -99;
  for (const n of await p.evaluate(() => window.names)) {
    const r = await p.evaluate((x) => window.render(x), n);
    loud = Math.max(loud, r.peak);
    console.log(n.padEnd(36) + [r.peak, r.all, r.phone].map((v) => v.toFixed(1).padStart(8)).join(''));
    if (out) { const d = Buffer.from(r.pcm, 'base64'), h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + d.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(44100, 24); h.writeUInt32LE(176400, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(d.length, 40); writeFileSync(out + '/' + n.replace(/ /g, '-') + '.wav', Buffer.concat([h, d])); }
  }
  console.log('loudest peak ' + loud.toFixed(1) + ' dB' + (loud > 0 ? ': TOO LOUD, it is cut off' : ''));
  if (loud > 0) process.exitCode = 1;
  await b.close();
})();
