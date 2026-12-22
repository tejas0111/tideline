import type { QualityLevel, SignalFrame } from '@tideline/protocol';
import { TideEngine, type Calibration } from '../src/index';

const STEP = 1000 / 30;
const CAL: Calibration = { breathFloor: 0, breathCeil: 1000, neutral: 500, blinkMs: 250, completedAt: 1 };

export interface Scenario {
  id: string;
  title: string;
  frames: SignalFrame[];
}

export interface EvalRow {
  id: string;
  title: string;
  seconds: number;
  /** Integral of scroll velocity over time (signal-seconds of forward motion). */
  net: number;
  peak: number;
  min: number;
  blinks: { single: number; double: number; long: number };
  pauses: number;
  resumes: number;
}

interface Opts {
  seconds: number;
  level?: (t: number) => number;
  blink?: (t: number) => boolean;
  present?: (t: number) => boolean;
  quality?: (t: number) => QualityLevel;
  talking?: (t: number) => boolean;
  expression?: (t: number) => string | null;
}

function makeFrames(o: Opts): SignalFrame[] {
  const frames: SignalFrame[] = [];
  const n = Math.round((o.seconds * 1000) / STEP);
  for (let i = 0; i < n; i++) {
    const t = i * STEP;
    const s = t / 1000;
    const level = o.level ? o.level(s) : 0.5 + 0.4 * Math.sin((s * 2 * Math.PI) / 5.2);
    frames.push({
      t,
      source: 'synthetic',
      breath: { chest: level * 1000, abdomen: null, rate: 14, confidence: 0.9 },
      face: {
        present: o.present ? o.present(s) : true,
        blink: o.blink ? o.blink(s) : false,
        talking: o.talking ? o.talking(s) : false,
        expression: o.expression ? o.expression(s) : 'neutral',
        confidence: 0.9,
      },
      cardio: { pulse: 68, hrvRmssd: 42, hrvStable: true },
      quality: { level: o.quality ? o.quality(s) : 'good', hint: null },
    });
  }
  return frames;
}

const inWindow = (s: number, a: number, b: number) => s >= a && s < b;

export const SCENARIOS: Scenario[] = [
  {
    id: 'steady-reading',
    title: 'Steady reading breath, no blinks',
    frames: makeFrames({ seconds: 12 }),
  },
  {
    id: 'exhale-shallow',
    title: 'Shallow exhale (0.6 → 0.3)',
    frames: makeFrames({ seconds: 6, level: (s) => Math.max(0.3, 0.6 - s * 0.06) }),
  },
  {
    id: 'exhale-deep',
    title: 'Deep exhale (0.9 → 0.15)',
    frames: makeFrames({ seconds: 6, level: (s) => Math.max(0.15, 0.9 - s * 0.15) }),
  },
  {
    id: 'look-away',
    title: 'Look away for 2 s',
    frames: makeFrames({ seconds: 10, present: (s) => !inWindow(s, 4, 6) }),
  },
  {
    id: 'poor-light-with-blink',
    title: 'Poor light while blinking',
    frames: makeFrames({
      seconds: 8,
      quality: (s) => (inWindow(s, 3, 5) ? 'poor' : 'good'),
      blink: (s) => inWindow(s, 3.4, 3.7),
    }),
  },
  {
    id: 'talking',
    title: 'Talking for 3 s',
    frames: makeFrames({ seconds: 8, talking: (s) => inWindow(s, 3, 6) }),
  },
  {
    id: 'double-blink',
    title: 'Two blinks 250 ms apart (settled breath)',
    frames: makeFrames({
      seconds: 6,
      level: () => 0.5,
      blink: (s) => inWindow(s, 2.0, 2.2) || inWindow(s, 2.45, 2.65),
    }),
  },
  {
    id: 'inhale-normal',
    title: 'Normal inhale (no rewind)',
    frames: makeFrames({ seconds: 4, level: (s) => Math.min(0.9, 0.3 + s * 0.3) }),
  },
  {
    id: 'inhale-held',
    title: 'Held full inhale (deliberate rewind)',
    frames: makeFrames({ seconds: 5, level: (s) => Math.min(1, 0.3 + s * 0.5) }),
  },
];

export function runScenario(scenario: Scenario): EvalRow {
  const engine = new TideEngine();
  engine.setCalibration(CAL);
  let net = 0;
  let peak = 0;
  let min = 0;
  let prevT = scenario.frames[0]?.t ?? 0;
  const blinks = { single: 0, double: 0, long: 0 };
  let pauses = 0;
  let resumes = 0;
  for (const frame of scenario.frames) {
    const out = engine.push(frame);
    const dt = (frame.t - prevT) / 1000;
    prevT = frame.t;
    net += out.scrollVelocity * dt;
    peak = Math.max(peak, Math.abs(out.scrollVelocity));
    min = Math.min(min, out.scrollVelocity);
    for (const ev of out.events) {
      if (ev.type === 'blink') blinks[ev.kind]++;
      else if (ev.type === 'pause') pauses++;
      else if (ev.type === 'resume') resumes++;
    }
  }
  return {
    id: scenario.id,
    title: scenario.title,
    seconds: (scenario.frames.length * STEP) / 1000,
    net: round(net),
    peak: round(peak),
    min: round(min),
    blinks,
    pauses,
    resumes,
  };
}

const round = (v: number) => Math.round(v * 1000) / 1000;

export function runAll(): EvalRow[] {
  return SCENARIOS.map(runScenario);
}

export function markdownTable(rows: EvalRow[]): string {
  const head = '| Scenario | s | net scroll | peak | min | blinks (1/2/long) | pauses | resumes |\n| --- | --- | --- | --- | --- | --- | --- | --- |';
  const body = rows
    .map(
      (r) =>
        `| ${r.title} | ${r.seconds.toFixed(1)} | ${r.net} | ${r.peak} | ${r.min} | ${r.blinks.single}/${r.blinks.double}/${r.blinks.long} | ${r.pauses} | ${r.resumes} |`,
    )
    .join('\n');
  return `${head}\n${body}`;
}
