import { describe, expect, it } from 'vitest';
import { dwellStep, dwellCommitReady } from '@tideline/signal-engine';
import { cycleIndex, phaseFromLevel } from './reading';
import { initialSheetScan, sheetScanStep, type SheetScanState } from './sheetScan';

const base: SheetScanState = { ...initialSheetScan, prevLevel: 0.42, movedAt: -10_000 };
const settled: SheetScanState = { ...base, prevPhase: 'hold' };

const input = (over: Partial<Parameters<typeof sheetScanStep>[3]> = {}) => ({
  count: 3,
  level: 0.42,
  blink: false,
  dwellOnly: false,
  usable: true,
  ...over,
});

/** Exhale long enough to count, then stop exhaling. */
function breatheOut(s: SheetScanState, now: number) {
  let x = s;
  for (let i = 0; i < 4; i++) x = sheetScanStep(x, 100, now + i * 100, input({ level: 0.42 - (i + 1) * 0.02 }));
  return x;
}

describe('sheet breath scan', () => {
  it('advances one item per completed exhale and wraps', () => {
    let s = breatheOut(settled, 1000);
    expect(s.prevPhase).toBe('exhale');
    s = sheetScanStep(s, 100, 1400, input({ level: 0.6 }));
    expect(s.index).toBe(1);
    s = breatheOut({ ...s, prevPhase: 'hold' }, 2000);
    s = sheetScanStep(s, 100, 2400, input({ level: 0.6 }));
    expect(s.index).toBe(2);
    s = breatheOut({ ...s, prevPhase: 'hold' }, 3000);
    s = sheetScanStep(s, 100, 3400, input({ level: 0.6 }));
    expect(s.index).toBe(0);
    expect(cycleIndex(2, 3)).toBe(0);
  });

  it('ignores a noisy single-sample dip as an exhale', () => {
    // One short dip then back: not a breath, so the scan must not move.
    let s = sheetScanStep(settled, 100, 1000, input({ level: 0.4 }));
    s = sheetScanStep(s, 100, 1100, input({ level: 0.42 }));
    expect(s.index).toBe(0);
    expect(s.moved).toBe(false);
  });

  it('arms on a steady breath and commits on a blink', () => {
    let s = sheetScanStep(settled, 250, 1000, input());
    for (let i = 0; i < 12; i++) {
      s = sheetScanStep(s, 100, 1100 + i * 100, input());
    }
    expect(s.dwell).toBeGreaterThanOrEqual(1);
    expect(s.armed).toBe(true);
    const out = sheetScanStep(s, 100, 2400, input({ blink: true }));
    expect(out.commit).toBe(true);
    expect(out.dwell).toBe(0);
  });

  it('does not commit a reflex blink right after the selection moves', () => {
    const moved = { ...base, movedAt: 900, dwell: 1, armed: true, armedSince: 950 };
    const out = sheetScanStep(moved, 100, 1000, input({ blink: true }));
    expect(out.commit).toBe(false);
  });

  it('commits in dwell-only mode only after a deliberate hold, and not again immediately', () => {
    let s = sheetScanStep(settled, 250, 1000, input({ dwellOnly: true }));
    for (let i = 0; i < 12; i++) {
      s = sheetScanStep(s, 100, 1100 + i * 100, input({ dwellOnly: true }));
    }
    expect(s.armed).toBe(true);
    // Held ~1.2 s so far: not yet the 2.5 s deliberate hold.
    const early = sheetScanStep(s, 100, 2400, input({ dwellOnly: true }));
    expect(early.commit).toBe(false);
    const late = sheetScanStep(s, 100, 4800, input({ dwellOnly: true }));
    expect(late.commit).toBe(true);
    // Cooldown: holding on must not toggle the same checkbox again.
    let after = late;
    for (let i = 0; i < 10; i++) after = sheetScanStep(after, 100, 4900 + i * 100, input({ dwellOnly: true }));
    expect(after.commit).toBe(false);
  });

  it('drains on an inhale, drops without a usable signal, and ignores empty sheets', () => {
    const armed = { ...base, dwell: 1, armed: true, armedSince: 500, prevLevel: 0.4, prevPhase: 'exhale' as const };
    const out = sheetScanStep(armed, 300, 1000, input({ level: 0.6 }));
    expect(out.dwell).toBe(0);
    expect(phaseFromLevel(0.4, 0.6)).toBe('inhale');
    const lost = sheetScanStep(armed, 300, 1000, input({ level: 0.4, usable: false }));
    expect(lost.dwell).toBeLessThan(0.2);
    expect(lost.commit).toBe(false);
    const empty = sheetScanStep(base, 100, 1000, input({ count: 0 }));
    expect(empty.index).toBe(0);
    expect(empty.commit).toBe(false);
    expect(dwellStep(0, 100, { stable: false, phase: 'hold' })).toBe(0);
    expect(dwellCommitReady(1, 3000, false)).toBe(false);
  });
});
