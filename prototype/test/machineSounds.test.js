import { describe, expect, it } from 'vitest';
import { MACHINE_SOUND, soundOf, soundsSince } from '../src/audio/machineSounds.js';
import { createAmbience } from '../src/audio/ambience.js';
import { moduleById } from '../src/ops/index.js';
import en from '../src/i18n/locales/en/ops.json';

/** A sound system that only writes down what is started. */
function fakeAudio(log) {
  const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime(v) { if (!(v > 0)) throw new Error('a ramp must stay above nothing'); }, setTargetAtTime() {} });
  const node = (kind) => ({ kind, gain: param(), frequency: param(), Q: param(), connect: (to) => to, start(t) { log.push([kind, t]); }, stop() {} });
  return class {
    constructor() { this.currentTime = 1; this.sampleRate = 100; this.destination = {}; }
    createGain() { return node('gain'); }
    createOscillator() { return node('tone'); }
    createBufferSource() { return node('noise'); }
    createBiquadFilter() { return node('filter'); }
    createBuffer() { return { getChannelData: () => new Float32Array(200) }; }
    resume() {} suspend() {}
  };
}

describe('what a machine lets one hear', () => {
  it('belongs to messages that exist', () => {
    for (const [id, sounds] of Object.entries(MACHINE_SOUND)) {
      expect(moduleById(id), id).toBeTruthy();
      for (const key of Object.keys(sounds)) expect(en[id].effects[key], id + '.' + key).toBeTruthy();
    }
  });
  it('has a sound for everything steel does in a connection', () => {
    const from = moduleById('connection').textFrom;
    for (const key of ['slipsSet', 'closesOnStand', 'stabbed', 'stabHard', 'spinning', 'tightening', 'tight', 'connects']) expect(soundOf('connection', key, from), key).toBeTruthy();
    expect(soundOf('connection', 'pressureGone', from)).toBeNull();
    expect(soundOf('mudPump', 'stabbed')).toBeNull();
  });
  it('hears each message once, the oldest first', () => {
    const newestFirst = [{ id: 5, key: 'tight' }, { id: 4, key: 'tightening' }, { id: 3, key: 'spun' }, { id: 2, key: 'spinning' }];
    expect(soundsSince(2, newestFirst, 'connection', ['hoist'])).toEqual(['pull', 'latch']);
    expect(soundsSince(5, newestFirst, 'connection', ['hoist'])).toEqual([]);
    expect(soundsSince(0, [{ id: 2, key: 'linksIn' }, { id: 1, key: 'linksOut' }], 'connection', [])).toEqual(['air']);
  });
  it('makes every one of them, and none while the sound is off', () => {
    const log = [], a = createAmbience({ AudioContext: fakeAudio(log) }), kinds = new Set(Object.values(MACHINE_SOUND).flatMap((m) => Object.values(m)));
    for (const k of kinds) a.machine(k);
    expect(log).toEqual([]);
    a.setEnabled(true);
    for (const k of kinds) { const n = log.length; a.machine(k, 0.5); expect(log.length, k).toBeGreaterThan(n); }
  });
});
