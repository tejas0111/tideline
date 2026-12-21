import type { SignalFrame } from '@tideline/protocol';

export interface DemoOptions {
  durationMs?: number;
  fps?: number;
  seed?: number;
}

/** Tiny deterministic PRNG so every replay is identical. */
function lcg(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

const BLINKS = [7.6, 18.2, 31.0, 31.45, 47.3, 63.1, 80.2];
const SMILES = [{ start: 24.0, end: 24.8 }, { start: 70.0, end: 70.8 }];

/**
 * A deterministic, clearly-labeled demo session. It is synthetic data -
 * never presented as a live measurement - but it has the same shape and
 * timing as a real SmartSpectra stream, so it drives the real gesture engine.
 */
export function generateDemoSession(opts: DemoOptions = {}): SignalFrame[] {
  const durationMs = opts.durationMs ?? 120_000;
  const fps = opts.fps ?? 30;
  const rnd = lcg(opts.seed ?? 7);
  const step = 1000 / fps;
  const n = Math.floor(durationMs / step);
  const frames: SignalFrame[] = [];

  for (let i = 0; i < n; i++) {
    const t = i * step;
    const sec = t / 1000;

    // Asymmetric breath: ~2s in, ~3.2s out.
    const cycle = 5.2;
    const p = (sec % cycle) / cycle;
    const level = p < 0.4 ? p / 0.4 : 1 - (p - 0.4) / 0.6;
    const jitter = (rnd() - 0.5) * 0.015;
    const chest = Math.max(0, (level + jitter) * 1000);

    const blink = BLINKS.some((b) => sec >= b && sec < b + 0.24);
    const smile = SMILES.some((s) => sec >= s.start && sec < s.end);
    const present = !(sec >= 55 && sec < 57.2);
    const quality = !present
      ? ({ level: 'poor', hint: "I can't see you - sit in front of the camera" } as const)
      : sec >= 40 && sec < 42
        ? ({ level: 'fair', hint: 'A little more light would help' } as const)
        : ({ level: 'good', hint: 'Ready' } as const);

    frames.push({
      t,
      source: 'replay',
      breath: {
        chest,
        abdomen: chest * 0.82 + 12,
        rate: 13.5 + Math.sin(sec / 30) * 0.8,
        confidence: 0.92,
      },
      face: {
        present,
        blink,
        talking: false,
        expression: smile ? 'smile' : 'neutral',
        confidence: present ? 0.93 : 0,
      },
      cardio: {
        pulse: 68 + Math.sin(sec / 20) * 3 + (rnd() - 0.5),
        hrvRmssd: 42 + Math.sin(sec / 13) * 5,
        hrvStable: sec > 5,
      },
      quality,
    });
  }
  return frames;
}

export const demoDurationMs = 120_000;
