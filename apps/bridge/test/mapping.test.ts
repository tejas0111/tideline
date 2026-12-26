import { describe, expect, it } from 'vitest';
import { mapMetrics, mapValidation, type RawMetrics } from '../src/mapping';

describe('SDK mapping', () => {
  it('reads the latest sample of each metric like the docs show', () => {
    const raw: RawMetrics = {
      breathing: {
        upperTrace: [{ value: 1 }, { value: 2 }],
        lowerTrace: [{ value: 9 }],
        rate: [{ value: 14.5 }],
      },
      cardio: { pulseRate: [{ value: 68 }, { value: 72 }], hrv: [{ rmssd: 42.1, stable: true }] },
      face: {
        blinking: [{ detected: false }, { detected: true }],
        talking: [{ detected: false }],
        expression: [{ stable: true, timestamp: 10, scores: [{ type: 'neutral', confidence: 0.2 }, { type: 'Smile', confidence: 0.91 }] }],
      },
    };
    const frame = mapMetrics(raw, 1234, 'camera', true, { level: 'good', hint: null });
    expect(frame.t).toBe(1234);
    expect(frame.source).toBe('camera');
    expect(frame.breath.chest).toBe(2);
    expect(frame.breath.abdomen).toBe(9);
    expect(frame.breath.rate).toBe(14.5);
    expect(frame.cardio.pulse).toBe(72);
    expect(frame.cardio.hrvRmssd).toBeCloseTo(42.1);
    expect(frame.cardio.hrvStable).toBe(true);
    expect(frame.face.blink).toBe(true);
    expect(frame.face.expression).toBe('smile');
  });

  it('reads the legacy single-label expression shape too', () => {
    const frame = mapMetrics({ face: { expression: [{ expression: 'Happy' }] } }, 0, 'camera', true, {
      level: 'good',
      hint: null,
    });
    expect(frame.face.expression).toBe('happy');
  });

  it('maps the numeric ExpressionType enum to the names the engine matches', () => {
    // ExpressionType: 5 = HAPPY, 6 = NEUTRAL (official data-types docs).
    const frame = mapMetrics(
      { face: { expression: [{ stable: true, scores: [{ type: 6, confidence: 0.3 }, { type: 5, confidence: 0.8 }] }] } },
      0,
      'camera',
      true,
      { level: 'good', hint: null },
    );
    expect(frame.face.expression).toBe('happy');
    expect(/smil|happy|joy|grin/.test(frame.face.expression ?? '')).toBe(true);
  });

  it('drops a low-confidence expression instead of guessing', () => {
    const frame = mapMetrics(
      { face: { expression: [{ scores: [{ type: 5, confidence: 0.4 }] }] } },
      0,
      'camera',
      true,
      { level: 'good', hint: null },
    );
    expect(frame.face.expression).toBeNull();
  });

  it('understands the SDK percentage confidence scale', () => {
    const happy = mapMetrics(
      { face: { expression: [{ scores: [{ type: 5, confidence: 80 }] }] } },
      0,
      'camera',
      true,
      { level: 'good', hint: null },
    );
    expect(happy.face.expression).toBe('happy');
    const unsure = mapMetrics(
      { face: { expression: [{ scores: [{ type: 5, confidence: 40 }] }] } },
      0,
      'camera',
      true,
      { level: 'good', hint: null },
    );
    expect(unsure.face.expression).toBeNull();
  });

  it('derives confidence from the SDK instead of hardcoding it', () => {
    const raw: RawMetrics = {
      breathing: { upperTrace: [{ value: 100 }], rate: [{ value: 14, confidence: 80 }] },
      face: { blinking: [{ detected: false, stable: true }] },
    };
    const frame = mapMetrics(raw, 0, 'camera', true, { level: 'good', hint: null });
    expect(frame.breath.confidence).toBeCloseTo(0.8);
    expect(frame.face.confidence).toBeCloseTo(0.9);

    const unstable = mapMetrics(
      { breathing: { upperTrace: [{ value: 100 }] }, face: { blinking: [{ stable: false }] } },
      0,
      'camera',
      true,
      { level: 'good', hint: null },
    );
    expect(unstable.breath.confidence).toBe(0.5);
    expect(unstable.face.confidence).toBe(0.5);
  });

  it('is honest about missing data instead of inventing numbers', () => {
    const frame = mapMetrics({}, 0, 'camera', false, { level: 'poor', hint: 'no face' });
    expect(frame.breath.chest).toBeNull();
    expect(frame.cardio.pulse).toBeNull();
    expect(frame.face.present).toBe(false);
    expect(frame.face.blink).toBe(false);
  });

  it('maps validation codes to presence and hints', () => {
    expect(mapValidation(1).present).toBe(false);
    expect(mapValidation(1).quality.level).toBe('poor');
    expect(mapValidation(0).quality.level).toBe('good');
    expect(mapValidation(5).quality.hint).toMatch(/dark/i);
    expect(mapValidation(14).quality.level).toBe('fair');
    expect(mapValidation(99, 'SDK said something odd').quality.hint).toBe('SDK said something odd');
  });
  it('keeps a blink that falls inside a multi-sample packet, not only the last sample', () => {
    const frame = mapMetrics(
      {
        face: { blinking: [{ detected: false }, { detected: true, stable: true }, { detected: false }] },
      },
      1000,
      'camera',
      true,
      { level: 'good', hint: null },
    );
    expect(frame.face.blink).toBe(true);
    expect(frame.face.confidence).toBeGreaterThan(0.5);
  });
});
