import { describe, expect, it } from 'vitest';
import { generateDemoSession } from '../src/demo';

describe('demo session', () => {
  const frames = generateDemoSession({ durationMs: 60_000, fps: 30 });

  it('is deterministic and labeled as a replay', () => {
    const again = generateDemoSession({ durationMs: 60_000, fps: 30 });
    expect(again.length).toBe(frames.length);
    expect(again[123]!.breath.chest).toBe(frames[123]!.breath.chest);
    expect(frames.every((f) => f.source === 'replay')).toBe(true);
  });

  it('breathes inside the calibration range with a plausible rate', () => {
    const levels = frames.map((f) => f.breath.chest ?? 0);
    expect(Math.min(...levels)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...levels)).toBeLessThanOrEqual(1020);
    const rates = frames.map((f) => f.breath.rate ?? 0);
    expect(Math.min(...rates)).toBeGreaterThan(10);
    expect(Math.max(...rates)).toBeLessThan(16);
  });

  it('produces scheduled blinks and smiles', () => {
    expect(frames.some((f) => f.face.blink)).toBe(true);
    expect(frames.some((f) => f.face.expression === 'smile')).toBe(true);
  });

  it('drops presence during the look-away window and warns about light', () => {
    const at = (seconds: number) => frames.find((f) => f.t >= seconds * 1000)!;
    expect(at(54.5).face.present).toBe(true);
    expect(at(55.5).face.present).toBe(false);
    expect(at(57.5).face.present).toBe(true);
    expect(at(40.5).quality.level).toBe('fair');
  });
});
