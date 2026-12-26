export type CalStepId = 'settle' | 'inhale' | 'exhale' | 'blink';

export interface CalStepContext {
  elapsedMs: number;
  /** Breath phase from the signal engine (or 'hold' before any frame). */
  phase: 'inhale' | 'exhale' | 'hold';
  /** True once this exhale step has seen exhaling. */
  sawExhale: boolean;
  /** Blink onsets counted during the blink step only. */
  blinks: number;
  framesSeen: number;
  mode: 'demo' | 'live';
}

/** Upper bounds so a missed breath never traps the user; the step still completes. */
export const STEP_LIMITS: Record<CalStepId, number> = {
  settle: 1200,
  inhale: 6000,
  exhale: 6000,
  blink: 6000,
};

/**
 * Whether the current calibration step has been satisfied by the signal.
 * Steps follow the measured breath (the engine's phase) and real blink
 * onsets - never a fixed timer alone. A live session with no frames at all
 * never advances, so the screen can say so instead of pretending.
 */
export function stepReady(id: CalStepId, ctx: CalStepContext): boolean {
  if (ctx.mode === 'live' && ctx.framesSeen === 0) return false;
  switch (id) {
    case 'settle':
      return ctx.elapsedMs >= STEP_LIMITS.settle;
    case 'inhale':
      // The inhale is complete when the breath turns around and starts to leave.
      return ctx.phase === 'exhale' || ctx.elapsedMs >= STEP_LIMITS.inhale;
    case 'exhale':
      // ...and the exhale is complete when the breath stops falling.
      return (ctx.sawExhale && ctx.phase !== 'exhale') || ctx.elapsedMs >= STEP_LIMITS.exhale;
    case 'blink':
      return ctx.blinks >= 2 || ctx.elapsedMs >= STEP_LIMITS.blink;
  }
}
