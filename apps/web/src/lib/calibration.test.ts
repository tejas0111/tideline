import { describe, expect, it } from 'vitest';
import { STEP_LIMITS, stepReady, type CalStepContext } from './calibration';

const ctx = (over: Partial<CalStepContext> = {}): CalStepContext => ({
  elapsedMs: 0,
  phase: 'hold',
  sawExhale: false,
  blinks: 0,
  framesSeen: 10,
  mode: 'live',
  ...over,
});

describe('calibration steps follow the measured signal', () => {
  it('never advances a live session with no frames, however long it waits', () => {
    for (const id of ['settle', 'inhale', 'exhale', 'blink'] as const) {
      expect(stepReady(id, ctx({ framesSeen: 0, elapsedMs: 60_000, phase: 'exhale', sawExhale: true, blinks: 5 }))).toBe(false);
    }
    // Demo signals are generated locally, so they are never "waiting for a camera".
    expect(stepReady('settle', ctx({ framesSeen: 0, elapsedMs: 1500, mode: 'demo' }))).toBe(true);
  });

  it('settles for a moment, then waits for the breath to turn around', () => {
    expect(stepReady('settle', ctx({ elapsedMs: 800 }))).toBe(false);
    expect(stepReady('settle', ctx({ elapsedMs: 1250 }))).toBe(true);
    expect(stepReady('inhale', ctx({ elapsedMs: 900, phase: 'inhale' }))).toBe(false);
    // Full inhale, then the breath starts to leave: the inhale is complete.
    expect(stepReady('inhale', ctx({ elapsedMs: 1500, phase: 'exhale' }))).toBe(true);
    // A held breath still advances at the limit.
    expect(stepReady('inhale', ctx({ elapsedMs: STEP_LIMITS.inhale, phase: 'hold' }))).toBe(true);
  });

  it('finishes the exhale when the breath stops falling', () => {
    // Before any exhale, "hold" is not an exhale.
    expect(stepReady('exhale', ctx({ elapsedMs: 2000, phase: 'hold', sawExhale: false }))).toBe(false);
    expect(stepReady('exhale', ctx({ elapsedMs: 2000, phase: 'exhale', sawExhale: true }))).toBe(false);
    expect(stepReady('exhale', ctx({ elapsedMs: 2000, phase: 'hold', sawExhale: true }))).toBe(true);
    expect(stepReady('exhale', ctx({ elapsedMs: STEP_LIMITS.exhale, phase: 'exhale' }))).toBe(true);
  });

  it('needs two blinks in the blink step, counted from its start, or the limit', () => {
    expect(stepReady('blink', ctx({ elapsedMs: 3000, blinks: 1 }))).toBe(false);
    expect(stepReady('blink', ctx({ elapsedMs: 3000, blinks: 2 }))).toBe(true);
    expect(stepReady('blink', ctx({ elapsedMs: STEP_LIMITS.blink, blinks: 0 }))).toBe(true);
  });
});
