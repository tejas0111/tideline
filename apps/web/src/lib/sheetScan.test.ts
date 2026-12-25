import { describe, expect, it } from 'vitest';
import { dwellStep, dwellCommitReady } from '@tideline/signal-engine';
import { cycleIndex, phaseFromLevel } from './reading';
import { sheetScanStep, type SheetScanState } from './sheetScan';

const base: SheetScanState = {
  index: 0,
  dwell: 0,
  armed: false,
  armedSince: null,
  prevLevel: 0.5,
  prevPhase: 'hold',
  prevBlink: false,
  movedAt: -10_000,
};

const input = (over: Partial<Parameters<typeof sheetScanStep>[3]> = {}) => ({
  count: 3,
  level: 0.42,
  blink: false,
  dwellOnly: false,
  ...over,
});

describe('sheet breath scan', () => {
  it('advances one item per completed exhale and wraps', () => {
    const a = sheetScanStep(base, 100, 1000, input({ level: 0.4 }));
    expect(a.index).toBe(0);
    expect(a.prevPhase).toBe('exhale');
    const b = sheetScanStep(a, 100, 2000, input({ level: 0.6 }));
    expect(b.index).toBe(1);
    expect(b.prevPhase).toBe('inhale');
    const c = sheetScanStep(b, 100, 3000, input({ level: 0.4 }));
    expect(c.index).toBe(1);
    expect(c.prevPhase).toBe('exhale');
    const d = sheetScanStep(c, 100, 4000, input({ level: 0.6 }));
    expect(d.index).toBe(2);
    const e = sheetScanStep(d, 100, 5000, input({ level: 0.4 }));
    const f = sheetScanStep(e, 100, 6000, input({ level: 0.6 }));
    expect(f.index).toBe(0);
    expect(cycleIndex(2, 3)).toBe(0);
  });

  it('arms on a steady breath and commits on a blink', () => {
    const settled = { ...base, prevLevel: 0.42, prevPhase: 'hold' as const };
    let s = sheetScanStep(settled, 250, 1000, input({ level: 0.42 }));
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

  it('commits in dwell-only mode only after a deliberate hold', () => {
    const settled = { ...base, prevLevel: 0.42, prevPhase: 'hold' as const };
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
  });

  it('drains the ring on an inhale and ignores empty sheets', () => {
    const armed = { ...base, dwell: 1, armed: true, armedSince: 500, prevLevel: 0.4, prevPhase: 'exhale' as const };
    const out = sheetScanStep(armed, 300, 1000, input({ level: 0.6 }));
    expect(out.dwell).toBe(0);
    expect(phaseFromLevel(0.4, 0.6)).toBe('inhale');
    const empty = sheetScanStep(base, 100, 1000, input({ count: 0 }));
    expect(empty.index).toBe(0);
    expect(empty.commit).toBe(false);
    expect(dwellStep(0, 100, { stable: false, phase: 'hold' })).toBe(0);
    expect(dwellCommitReady(1, 3000, false)).toBe(false);
  });
});
