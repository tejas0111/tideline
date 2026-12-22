export interface SessionPoint {
  /** ms since the session started */
  t: number;
  /** normalized breath level, 0 = full exhale, 1 = full inhale */
  level: number;
}

export type SessionActionKind = 'open' | 'back' | 'pause' | 'resume' | 'smile';

export interface SessionAction {
  t: number;
  kind: SessionActionKind;
}

export interface SessionSummary {
  durationMs: number;
  /** Duration minus paused stretches. */
  activeMs: number;
  breaths: number;
  avgBreathRate: number | null;
  opens: number;
  backs: number;
  pauses: number;
  smiles: number;
  deepest: number;
  /** Downsampled breath levels for the chart, 0..1. */
  path: number[];
  actions: SessionAction[];
}

const HIGH = 0.65;
const LOW = 0.35;

/**
 * Turns a session's breath samples and actions into the numbers and the shape
 * shown on the end-of-session chart. Pure: no DOM, no storage.
 */
export function summarizeSession(
  points: SessionPoint[],
  actions: SessionAction[] = [],
  options: { pathSize?: number } = {},
): SessionSummary {
  const pathSize = options.pathSize ?? 120;
  if (points.length === 0) {
    return {
      durationMs: 0,
      activeMs: 0,
      breaths: 0,
      avgBreathRate: null,
      opens: 0,
      backs: 0,
      pauses: 0,
      smiles: 0,
      deepest: 0,
      path: [],
      actions: [...actions],
    };
  }

  const sorted = [...points].sort((a, b) => a.t - b.t);
  const first = sorted[0]!;
  const last = sorted[sorted.length - 1]!;
  const durationMs = Math.max(0, last.t - first.t);

  let pausedFor = 0;
  const paused: Array<[number, number]> = [];
  let pauseStart: number | null = null;
  for (const action of [...actions].sort((a, b) => a.t - b.t)) {
    if (action.kind === 'pause' && pauseStart === null) pauseStart = action.t;
    else if (action.kind === 'resume' && pauseStart !== null) {
      paused.push([pauseStart, action.t]);
      pausedFor += Math.max(0, action.t - pauseStart);
      pauseStart = null;
    }
  }
  if (pauseStart !== null) {
    paused.push([pauseStart, last.t]);
    pausedFor += Math.max(0, last.t - pauseStart);
  }
  const activeMs = Math.max(0, durationMs - pausedFor);
  const isActive = (t: number) => !paused.some(([a, b]) => t >= a && t < b);

  // Count completed breaths with hysteresis, only while the session is active,
  // so a long pause cannot inflate the rate.
  let breaths = 0;
  let high = false;
  let deepest = 0;
  for (const point of sorted) {
    if (!isActive(point.t)) continue;
    deepest = Math.max(deepest, point.level);
    if (!high && point.level >= HIGH) high = true;
    else if (high && point.level <= LOW) {
      high = false;
      breaths += 1;
    }
  }

  const path: number[] = [];
  const bucket = Math.max(1, Math.ceil(sorted.length / pathSize));
  for (let i = 0; i < sorted.length; i += bucket) {
    const slice = sorted.slice(i, i + bucket);
    const avg = slice.reduce((sum, p) => sum + p.level, 0) / slice.length;
    path.push(Math.round(avg * 1000) / 1000);
  }

  const count = (kind: SessionActionKind) => actions.filter((a) => a.kind === kind).length;
  return {
    durationMs,
    activeMs,
    breaths,
    avgBreathRate: activeMs > 5000 ? Math.round((breaths / (activeMs / 60000)) * 10) / 10 : null,
    opens: count('open'),
    backs: count('back'),
    pauses: count('pause'),
    smiles: count('smile'),
    deepest: Math.round(deepest * 1000) / 1000,
    path,
    actions: [...actions],
  };
}

/** SVG path for the chart, in a 0..w by 0..h box. */
export function chartPath(path: number[], width = 720, height = 160, pad = 8): string {
  if (path.length === 0) return '';
  const x = (i: number) => pad + (i / Math.max(1, path.length - 1)) * (width - pad * 2);
  const y = (v: number) => height - pad - v * (height - pad * 2);
  return path.map((v, i) => `${i === 0 ? 'M' : 'L'} ${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');
}
