export type BreathPhase = 'inhale' | 'exhale' | 'hold';

export interface Calibration {
  /** Raw breath trace value at full exhale. */
  breathFloor: number;
  /** Raw breath trace value at full inhale. */
  breathCeil: number;
  /** Raw value at rest (usually halfway). */
  neutral: number;
  /** Typical blink duration in ms. */
  blinkMs: number;
  completedAt: number | null;
}

export const defaultCalibration: Calibration = {
  breathFloor: 0,
  breathCeil: 1,
  neutral: 0.5,
  blinkMs: 250,
  completedAt: null,
};

export type TideEvent =
  | { type: 'blink'; kind: 'single' | 'double' | 'long'; t: number }
  | { type: 'smile'; t: number }
  | { type: 'pause'; reason: 'lookAway' | 'manual' | 'quality'; t: number }
  | { type: 'resume'; t: number }
  | { type: 'break'; t: number };

export interface EngineOutput {
  t: number;
  /** Normalized breath position, 0 = full exhale, 1 = full inhale. */
  breathLevel: number;
  breathPhase: BreathPhase;
  /** -1..1. Positive scrolls forward (down). */
  scrollVelocity: number;
  paused: boolean;
  events: TideEvent[];
  quality: import('@tideline/protocol').QualitySample;
  facePresent: boolean;
  diagnostics: EngineDiagnostics;
}

export type GateReason = 'ok' | 'no-face' | 'poor-quality' | 'paused' | 'talking';

/** The decision chain behind the current frame, exposed for the UI and tests. */
export interface EngineDiagnostics {
  /** Normalized breath slope, level per second. */
  slope: number;
  /** Velocity before smoothing, -1..1. */
  targetVelocity: number;
  deepInhaleMs: number;
  blinkActive: boolean;
  lastBlinkMs: number | null;
  smileFrames: number;
  gate: GateReason;
}

export interface FocusTarget {
  id: string;
  /** Viewport-relative top in px. */
  top: number;
  height: number;
}

export interface FocusBand {
  top: number;
  bottom: number;
}

export interface EngineOptions {
  /** 0.5..2. Multiplies breath-driven velocity. */
  sensitivity?: number;
  /** Direction of exhale, false = forward. */
  invert?: boolean;
  /** How much a deep inhale rewinds, 0..1. */
  rewind?: number;
  singleBlinkDelayMs?: number;
  doubleBlinkGapMs?: number;
  longBlinkMs?: number;
  minBlinkMs?: number;
  maxBlinkMs?: number;
  smileRefractoryMs?: number;
  pauseAfterAwayMs?: number;
  resumeAfterPresentMs?: number;
  breakAfterMs?: number;
}
