import { describe, it, expect } from 'vitest';
import { pickTier, QUALITY_TIERS } from '../src/scene/rig.js';

describe('render quality tiers (Prototype 0.4)', () => {
  it('defaults desktop browsers to high', () => {
    expect(pickTier({ userAgent: 'Mozilla/5.0 (X11; Linux x86_64) Chrome/130', screenW: 1920, screenH: 1080 })).toBe('high');
  });
  it('defaults phones to medium', () => {
    expect(pickTier({ userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 6) Mobile', screenW: 412, screenH: 915 })).toBe('medium');
    expect(pickTier({ userAgent: '', screenW: 390, screenH: 844 })).toBe('medium');
  });
  it('honours an explicit ?quality= override', () => {
    expect(pickTier({ search: '?quality=low', userAgent: 'Android' })).toBe('low');
    expect(pickTier({ search: '?x=1&quality=high', userAgent: 'Android' })).toBe('high');
    expect(pickTier({ search: '?quality=ultra', userAgent: 'Android' })).toBe('medium');
  });
  it('keeps every tier within the mobile-safe limits', () => {
    for (const t of Object.values(QUALITY_TIERS)) {
      expect(t.pixelRatio).toBeLessThanOrEqual(2);
      expect(t.shadowMap).toBeLessThanOrEqual(4096);
      expect(t.particles).toBeGreaterThan(0);
    }
    expect(QUALITY_TIERS.medium.shadowMap).toBeLessThanOrEqual(2048);
  });
});
