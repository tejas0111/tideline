import { describe, expect, it } from 'vitest';
import type { SignalFrame } from '@tideline/protocol';
import { CaptureStats } from '../src/stats';

const frame = (t: number, o: Partial<{ blink: boolean; expression: string | null; rate: number | null; pulse: number | null; present: boolean }> = {}): SignalFrame => ({
  t,
  source: 'camera',
  breath: { chest: 0.5, abdomen: null, rate: o.rate ?? 14, confidence: 0.8 },
  face: { present: o.present ?? true, blink: o.blink ?? false, talking: false, expression: o.expression ?? null, confidence: 0.9 },
  cardio: { pulse: o.pulse ?? 70, hrvRmssd: 40, hrvStable: true },
  quality: { level: 'good', hint: null },
});

describe('capture stats', () => {
  it('counts frames, blinks, smiles, presence and medians', () => {
    const s = new CaptureStats();
    s.add(frame(0));
    s.add(frame(100, { blink: true }));
    s.add(frame(200, { blink: true }));
    s.add(frame(300, { expression: 'smile', rate: 18, pulse: 62 }));
    s.add(frame(400, { expression: 'smile', rate: 16, pulse: 80 }));
    s.add(frame(500, { present: false, rate: null, pulse: null }));
    s.add(frame(900, { rate: 12, pulse: 72 }));
    const m = s.summary();
    expect(m.frames).toBe(7);
    expect(m.seconds).toBeCloseTo(0.9, 5);
    expect(m.blinks).toBe(1);
    expect(m.smiles).toBe(1);
    expect(m.presentRatio).toBeCloseTo(6 / 7, 3);
    expect(m.breathRateMedian).toBe(14);
    expect(m.pulseMedian).toBe(70);
  });

  it('is empty before any frame', () => {
    const m = new CaptureStats().summary();
    expect(m.frames).toBe(0);
    expect(m.breathRateMedian).toBeNull();
    expect(m.pulseMedian).toBeNull();
  });
});
