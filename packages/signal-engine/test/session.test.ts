import { describe, expect, it } from 'vitest';
import { chartPath, summarizeSession, type SessionPoint } from '../src/session';

const sine = (seconds: number, period = 5): SessionPoint[] => {
  const points: SessionPoint[] = [];
  for (let t = 0; t <= seconds * 1000; t += 100) {
    points.push({ t, level: 0.5 + 0.45 * Math.sin((t / 1000 / period) * Math.PI * 2) });
  }
  return points;
};

describe('session summary', () => {
  it('handles an empty session', () => {
    const s = summarizeSession([], []);
    expect(s.durationMs).toBe(0);
    expect(s.path).toEqual([]);
    expect(s.avgBreathRate).toBeNull();
  });

  it('counts completed breaths with hysteresis', () => {
    // 20 s at a 5 s period = four full cycles.
    const s = summarizeSession(sine(20));
    expect(s.breaths).toBe(4);
    expect(s.deepest).toBeGreaterThan(0.9);
    expect(s.avgBreathRate).not.toBeNull();
    expect(s.avgBreathRate!).toBeGreaterThan(8);
    expect(s.avgBreathRate!).toBeLessThan(16);
  });

  it('excludes paused time from the active duration', () => {
    const s = summarizeSession(sine(20), [
      { t: 5000, kind: 'pause' },
      { t: 10000, kind: 'resume' },
    ]);
    expect(s.durationMs).toBeGreaterThan(19000);
    expect(s.activeMs).toBeCloseTo(s.durationMs - 5000, -2);
    expect(s.pauses).toBe(1);
  });

  it('counts actions, keeping smiles separate from backs', () => {
    const s = summarizeSession(sine(10), [
      { t: 1000, kind: 'open' },
      { t: 2000, kind: 'open' },
      { t: 3000, kind: 'back' },
      { t: 4000, kind: 'smile' },
      { t: 5000, kind: 'pause' },
      { t: 6000, kind: 'resume' },
    ]);
    expect(s.opens).toBe(2);
    expect(s.backs).toBe(1);
    expect(s.smiles).toBe(1);
    expect(s.pauses).toBe(1);
  });

  it('downsamples the path to the requested size', () => {
    const s = summarizeSession(sine(30), [], { pathSize: 40 });
    expect(s.path.length).toBeLessThanOrEqual(40);
    expect(Math.max(...s.path)).toBeLessThanOrEqual(1);
    expect(Math.min(...s.path)).toBeGreaterThanOrEqual(0);
  });

  it('draws a chart path', () => {
    expect(chartPath([])).toBe('');
    const d = chartPath([0, 0.5, 1], 100, 50);
    expect(d.startsWith('M ')).toBe(true);
    expect(d.split('L').length).toBe(3);
  });
});
