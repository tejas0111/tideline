import { describe, expect, it } from 'vitest';
import { advanceStep, chunkText, clamp, cycleIndex, focusBand, formatClock, phaseFromLevel, readingProgress, velocityToPixels } from './reading';

describe('reading helpers', () => {
  it('clamps', () => {
    expect(clamp(5, 0, 3)).toBe(3);
    expect(clamp(-1, 0, 3)).toBe(0);
  });

  it('turns velocity into pixels per frame', () => {
    expect(velocityToPixels(1, 1000, 260)).toBe(260);
    expect(velocityToPixels(0.5, 16, 260)).toBeCloseTo(2.08);
    expect(velocityToPixels(-1, 500, 260)).toBe(-130);
  });

  it('computes progress and handles a short page', () => {
    expect(readingProgress(0, 2000, 1000)).toBe(0);
    expect(readingProgress(500, 2000, 1000)).toBe(0.5);
    expect(readingProgress(900, 2000, 1000)).toBe(0.9);
    expect(readingProgress(1200, 2000, 1000)).toBe(1);
    expect(readingProgress(10, 500, 1000)).toBe(0);
  });

  it('puts the focus band in the upper half of the viewport', () => {
    expect(focusBand({ top: 100, height: 800 })).toEqual({ top: 276, bottom: 500 });
  });

  it('formats a clock', () => {
    expect(formatClock(0)).toBe('0:00');
    expect(formatClock(65_000)).toBe('1:05');
    expect(formatClock(-5)).toBe('0:00');
  });

  it('advances a reading step and clamps to the page', () => {
    expect(advanceStep(100, 1000, 30)).toBe(190);
    expect(advanceStep(950, 1000, 30)).toBe(1000);
    expect(advanceStep(10, 1000, 30, 1)).toBe(40);
    expect(advanceStep(0, 0, 30)).toBe(0);
  });

  it('chunks speech at sentence boundaries under the limit', () => {    expect(chunkText('')).toEqual([]);
    expect(chunkText('One sentence.')).toEqual(['One sentence.']);
    const long = Array.from({ length: 40 }, (_, i) => `This is sentence number ${i}.`).join(' ');
    const chunks = chunkText(long, 120);
    expect(chunks.length).toBeGreaterThan(1);
    for (const c of chunks) expect(c.length).toBeLessThanOrEqual(120);
    expect(chunks.join(' ')).toBe(long);
  });

  it('cycles through every item, not just the first two', () => {
    expect(cycleIndex(0, 3)).toBe(1);
    expect(cycleIndex(1, 3)).toBe(2);
    expect(cycleIndex(2, 3)).toBe(0);
    expect(cycleIndex(4, 2)).toBe(1);
    expect(cycleIndex(0, 0)).toBe(0);
  });

  it('infers the breath phase from the raw level, with a deadband', () => {
    expect(phaseFromLevel(0.4, 0.6)).toBe('inhale');
    expect(phaseFromLevel(0.6, 0.4)).toBe('exhale');
    expect(phaseFromLevel(0.5, 0.505)).toBe('hold');
  });
});
