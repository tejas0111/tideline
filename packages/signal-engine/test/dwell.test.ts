import { describe, expect, it } from 'vitest';
import { dwellCommitReady, dwellStep } from '../src/dwell';

describe('breath-aware dwell', () => {
  it('fills to armed in about a second of steady exhale', () => {
    let d = 0;
    for (let i = 0; i < 27; i++) d = dwellStep(d, 33, { stable: true, phase: 'exhale' });
    expect(d).toBeGreaterThan(0.95);
    expect(d).toBeLessThanOrEqual(1);
    for (let i = 0; i < 10; i++) d = dwellStep(d, 33, { stable: true, phase: 'hold' });
    expect(d).toBe(1);
  });

  it('drains when the target is lost', () => {
    const d = dwellStep(1, 175, { stable: false, phase: 'hold' });
    expect(d).toBeCloseTo(0.5, 1);
  });

  it('drains faster on an inhale than on a lost signal', () => {
    const inhale = dwellStep(1, 100, { stable: true, phase: 'inhale' });
    const lost = dwellStep(1, 100, { stable: false, phase: 'hold' });
    expect(inhale).toBeLessThan(lost);
  });

  it('never leaves 0..1 and ignores bad dt', () => {
    expect(dwellStep(0.999, 1000, { stable: true, phase: 'exhale' })).toBe(1);
    expect(dwellStep(0.01, 1000, { stable: false, phase: 'hold' })).toBe(0);
    expect(dwellStep(0.4, 0, { stable: true, phase: 'exhale' })).toBe(0.4);
    expect(dwellStep(0.4, Number.NaN, { stable: true, phase: 'exhale' })).toBe(0.4);
  });

  it('drains while the page is still moving (a blink mid-scroll must not commit)', () => {
    let d = 1;
    d = dwellStep(d, 100, { stable: true, phase: 'exhale', moving: true });
    expect(d).toBeLessThan(0.8);
    d = dwellStep(d, 100, { stable: true, phase: 'exhale', moving: false });
    expect(d).toBeGreaterThan(0.8);
  });

  it('respects a person-tuned fill time', () => {
    let slow = 0;
    let fast = 0;
    for (let i = 0; i < 10; i++) {
      slow = dwellStep(slow, 33, { stable: true, phase: 'exhale' });
      fast = dwellStep(fast, 33, { stable: true, phase: 'exhale' }, { fillMs: 450 });
    }
    expect(fast).toBeGreaterThan(slow);
    expect(fast).toBeLessThanOrEqual(1);
  });
});

describe('dwell-only commit', () => {
  it('requires an armed ring, a hold and the setting', () => {
    expect(dwellCommitReady(1, 1700, true)).toBe(true);
    expect(dwellCommitReady(0.9, 5000, true)).toBe(false);
    expect(dwellCommitReady(1, 500, true)).toBe(false);
    expect(dwellCommitReady(1, 5000, false)).toBe(false);
  });
});
