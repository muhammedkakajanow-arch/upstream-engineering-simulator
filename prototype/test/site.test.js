import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { TIMES, TIME_ORDER, nextTime, mixTime } from '../src/scene/timeOfDay.js';
import { bakeLightPools, patchWorldFxShader, applyWorldFx, POOL_AREA } from '../src/scene/worldFx.js';
import { applyWeathering, createWeatherTexture } from '../src/scene/weathering.js';
import { terrainHeight, roadDistance, padShade, PAD, ACCESS_ROAD, FIELD_ROAD } from '../src/scene/terrain.js';
import { poseWorker, routePoint } from '../src/scene/crew.js';
import { mudPoint, WELL } from '../src/scene/subsurface.js';
import { placeLabels } from '../src/learn/hotspots.js';
import { loudness } from '../src/audio/ambience.js';
import { speakable, splitForSpeech, webProvider, silentProvider, androidProvider } from '../src/voice/voice.js';
import { HOTSPOTS } from '../src/learn/equipmentCatalogue.js';
import { spokenTitle } from '../src/learn/hotspots.js';
import { LANGS, DEFAULT_LANG, setLang } from '../src/i18n/i18n.js';

describe('time of day', () => {
  it('cycles and blends', () => {
    expect(TIME_ORDER.map(nextTime)).toEqual(['sunset', 'night', 'day']);
    const m = mixTime(TIMES.day, TIMES.night, 0.5);
    expect(m.lamps).toBeCloseTo(0.5);
    expect(Math.hypot(...m.sunDir)).toBeCloseTo(1);
    expect(mixTime(TIMES.day, TIMES.night, 7).stars).toBe(1);
  });
  it('defines the same keys for every time and lights the lamps only in the evening', () => {
    for (const k of TIME_ORDER) expect(Object.keys(TIMES[k]).sort()).toEqual(Object.keys(TIMES.day).sort());
    expect(TIMES.day.lamps).toBe(0);
    expect(TIMES.night.lamps).toBe(1);
  });
});

describe('world shader additions', () => {
  it('bakes brighter ground under a lamp than far away, in the right channel', () => {
    const m = bakeLightPools([{ pos: [10, 7, 10], level: 'low' }, { pos: [0, 10, 0], aim: [0, -1, 0], level: 'high' }], 96);
    const at = (x, z, c) => m.data[(Math.floor(((z - POOL_AREA.minZ) / (POOL_AREA.maxZ - POOL_AREA.minZ)) * m.height) * m.width + Math.floor(((x - POOL_AREA.minX) / (POOL_AREA.maxX - POOL_AREA.minX)) * m.width)) * 4 + c];
    expect(at(10, 10, 0)).toBeGreaterThan(120);
    expect(at(-50, -40, 0)).toBe(0);
    expect(at(0, 0, 1)).toBeGreaterThan(80);
    expect(at(40, 40, 1)).toBe(0);
  });
  it('patches the standard shader and keeps the weathering patch', () => {
    const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
    patchWorldFxShader(sh);
    expect(sh.vertexShader).toContain('vFxPos');
    expect(sh.fragmentShader).toContain('fxPool');
    const m = new THREE.MeshStandardMaterial({ name: 'Paint_Blue' });
    applyWeathering(m, createWeatherTexture(8));
    expect(applyWorldFx(m)).toBe(true);
    expect(applyWorldFx(m)).toBe(false);
    const s2 = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
    m.onBeforeCompile(s2, null);
    expect(s2.fragmentShader).toContain('wxMap');
    expect(s2.fragmentShader).toContain('fxNight');
    expect(m.customProgramCacheKey()).toBe('fx|wx-world');
    expect(applyWorldFx(new THREE.MeshBasicMaterial())).toBe(false);
  });
});

describe('surroundings', () => {
  it('are level on the pad and along the roads, with hills far away', () => {
    for (let x = PAD.minX; x <= PAD.maxX; x += 12) for (let z = PAD.minZ; z <= PAD.maxZ; z += 12) expect(terrainHeight(x, z)).toBe(0);
    for (const [x, z] of [...ACCESS_ROAD.slice(1), ...FIELD_ROAD.slice(1, -1)]) { expect(roadDistance(x, z)).toBeLessThan(3); expect(Math.abs(terrainHeight(x, z))).toBeLessThan(0.05); }
    let top = 0;
    for (let a = 0; a < 6.28; a += 0.1) top = Math.max(top, terrainHeight(Math.cos(a) * 900, Math.sin(a) * 900));
    expect(top).toBeGreaterThan(30);
    expect(terrainHeight(300, -200)).toBe(terrainHeight(300, -200));
  });
  it('shades the pad next to equipment', () => {
    const grid = { nx: 80, nz: 64, cell: 1.5, minX: -60, minZ: -44, open: new Uint8Array(640).fill(255) };
    const c = 32 * 80 + 40;
    grid.open[c >> 3] = 0;
    const m = padShade(grid, [], 160);
    const v = (x, z) => m.data[Math.floor(((z + 44) / 96) * m.height) * m.width + Math.floor(((x + 60) / 120) * m.width)];
    expect(v(4, 4.5)).toBeLessThan(v(40, 40) * 0.85);
  });
});

describe('living details', () => {
  it('poses stay within natural joint angles', () => {
    for (const a of ['idle', 'walk', 'work', 'signal', 'note']) for (let t = 0; t < 12; t += 0.37) {
      const p = poseWorker(a, t, 0.4, t);
      for (const v of [p.lean, p.bob, ...p.armL, ...p.armR, p.legL, p.legR]) expect(Number.isFinite(v)).toBe(true);
      expect(Math.abs(p.legL)).toBeLessThan(0.7);
      expect(Math.abs(p.lean)).toBeLessThan(0.35);
    }
  });
  it('routes are closed and continuous', () => {
    const r = [[0, 0], [10, 0], [10, 10]];
    const L = routePoint(r, 0).length;
    expect(routePoint(r, L + 3).x).toBeCloseTo(3);
    let prev = routePoint(r, 0);
    for (let d = 0.2; d < L; d += 0.2) { const p = routePoint(r, d); expect(Math.hypot(p.x - prev.x, p.z - prev.z)).toBeLessThan(0.21); prev = p; }
  });
  it('mud goes down inside the string and comes back up in the annulus', () => {
    expect(mudPoint(0, 1).y).toBeCloseTo(WELL.top);
    let y = Infinity;
    for (let u = 0; u < 0.4; u += 0.01) { const p = mudPoint(u, 1, 1); expect(p.phase).toBe('down'); expect(Math.abs(p.x)).toBeLessThan(WELL.pipeR); expect(p.y).toBeLessThan(y); y = p.y; }
    y = -Infinity;
    for (let u = 0.445; u < 1; u += 0.01) for (const j of [-1, 0, 1]) { const p = mudPoint(u, -1, j); expect(p.phase).toBe('up'); expect(-p.x).toBeGreaterThan(WELL.pipeR); expect(-p.x).toBeLessThan(WELL.holeR); if (j === 0) { expect(p.y).toBeGreaterThan(y); y = p.y; } }
  });
  it('sound gets quieter with distance', () => {
    expect(loudness(1)).toBe(1);
    expect(loudness(60)).toBeLessThan(loudness(20));
  });
});

describe('marker labels', () => {
  const at = (id, left, top, priority = 1, labelW = 80) => ({ id, priority, distance: 10, labelW, place: { visible: true, left, top } });
  it('drops texts that would cover other markers, but never the open one', () => {
    const items = [at('a', 100, 100), at('b', 150, 104), at('c', 100, 200), at('d', 390, 300)];
    expect([...placeLabels(items, null, 400)].sort()).toEqual(['b', 'c']);
    expect(placeLabels(items, 'a', 400).has('a')).toBe(true);
  });
});

describe('voice', () => {
  it('prepares text for speech engines', () => {
    expect(speakable('Насос № 1 — «сердце» системы')).toBe('Насос номер 1, сердце системы');
    const parts = splitForSpeech('Первое предложение. Второе предложение! Третье?', 25);
    expect(parts).toEqual(['Первое предложение.', 'Второе предложение!', 'Третье?']);
  });
  it('cuts every card into pieces that speech engines can finish, in every language', () => {
    for (const { id } of LANGS) {
      setLang(id, { persist: false });
      for (const h of HOTSPOTS) for (const p of splitForSpeech(spokenTitle(h) + '. ' + h.what + ' ' + h.purpose)) expect(p.length, id + ' ' + h.id).toBeLessThan(260);
    }
    setLang(DEFAULT_LANG, { persist: false });
  });
  it('is silent without a Russian voice and speaks with one', async () => {
    expect(silentProvider.canSpeak()).toBe(false);
    const said = [];
    const win = (voices) => ({
      speechSynthesis: { getVoices: () => voices, cancel() {}, speak(u) { said.push(u.text); u.onend(); }, addEventListener() {} },
      SpeechSynthesisUtterance: class { constructor(t) { this.text = t; } },
    });
    const none = webProvider(win([{ lang: 'en-US' }]));
    expect(none.canSpeak('ru')).toBe(false);
    expect(await none.speak('Привет.', 'ru')).toBe(false);
    const ru = webProvider(win([{ lang: 'ru-RU', localService: true }]));
    expect(ru.canSpeak('ru')).toBe(true);
    expect(await ru.speak('Привет. Это буровая.', 'ru')).toBe(true);
    expect(said.join(' ')).toBe('Привет. Это буровая.');
    expect(ru.canListen()).toBe(false);
  });
  it('uses the Android plugin according to what the device reports', async () => {
    const calls = [];
    const p = await androidProvider({ available: async () => ({ tts: { en: false, ru: true }, stt: false }), speak: async (o) => calls.push(o.text), stop: async () => {}, listen: async () => ({ text: 'насос' }) });
    expect(p.canSpeak('ru')).toBe(true);
    expect(p.canListen('ru')).toBe(false);
    await p.speak('Насос № 2', 'ru');
    expect(calls).toEqual(['Насос номер 2']);
  });
});
