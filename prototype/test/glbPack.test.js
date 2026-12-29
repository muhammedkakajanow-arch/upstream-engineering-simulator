// Smaller triangle lists in the built app (ROADMAP 1h.9d).
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { isPacked, packGlb, unpackGlb } from '../src/core/glbPack.js';

const root = new URL('../public/assets3d/', import.meta.url);
const models = readdirSync(root, { recursive: true }).filter((f) => f.endsWith('.glb'));
const read = (f) => new Uint8Array(readFileSync(new URL(f, root)));

describe('packed models', () => {
  it('come back exactly as they were, every one of them', () => {
    expect(models.length).toBeGreaterThan(40);
    for (const f of models) {
      const was = read(f), b = packGlb(read(f));
      expect(isPacked(b), f).toBe(true);
      expect(b.length).toBe(was.length);
      expect(Buffer.compare(Buffer.from(unpackGlb(b)), Buffer.from(was)), f).toBe(0);
    }
  });
  it('an ordinary file is left alone', () => {
    const b = read('models/crew.glb');
    expect(isPacked(b)).toBe(false);
    expect(Buffer.compare(Buffer.from(unpackGlb(b)), readFileSync(new URL('models/crew.glb', root)))).toBe(0);
  });
  it('is not packed twice, nor anything else', () => {
    const b = packGlb(read('models/crew.glb'));
    expect(() => packGlb(b)).toThrow(/GLB/);
    expect(() => packGlb(new Uint8Array(64))).toThrow(/GLB/);
  });
  it('makes the archive of the app clearly smaller', () => {
    const f = 'offshore/platform_main.glb';
    expect(deflateSync(packGlb(read(f))).length).toBeLessThan(0.85 * deflateSync(read(f)).length);
  });
  it('the files in public/ stay ordinary GLB files', () => {
    for (const f of models) expect(isPacked(read(f)), f).toBe(false);
  });
});
