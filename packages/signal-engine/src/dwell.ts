import type { BreathPhase } from './types';

export interface DwellInput {
  /** A target is focused, the face is present, quality is usable and not paused. */
  stable: boolean;
  phase: BreathPhase;
  /** The page is still scrolling; a blink now is probably a reflex. */
  moving?: boolean;
}

export interface DwellOptions {
  /** Time to fill while steady. */
  fillMs?: number;
  /** Time to drain when the signal is lost. */
  drainMs?: number;
  /** Faster drain while inhaling: an inhale is not a commitment posture. */
  inhaleDrainMs?: number;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/**
 * Breath-aware dwell. The focused target only becomes actionable after the
 * ring has been held steady for a while, and an inhale pulls it back. This
 * makes commit a compound gesture (steady breath + blink) instead of a single
 * reflex, without asking the user to do anything extra when they are ready.
 */
export function dwellStep(current: number, dtMs: number, input: DwellInput, options: DwellOptions = {}): number {
  const fillMs = options.fillMs ?? 900;
  const drainMs = options.drainMs ?? 350;
  const inhaleDrainMs = options.inhaleDrainMs ?? 180;
  const c = clamp01(current);
  if (!Number.isFinite(dtMs) || dtMs <= 0) return c;
  if (!input.stable) return clamp01(c - dtMs / drainMs);
  if (input.moving) return clamp01(c - dtMs / drainMs);
  if (input.phase === 'inhale') return clamp01(c - dtMs / inhaleDrainMs);
  return clamp01(c + dtMs / fillMs);
}

/**
 * Dwell-only commit: for people who cannot blink reliably, holding an armed
 * ring still for a moment is enough. Off by default; a blink is faster.
 */
export function dwellCommitReady(dwell: number, armedForMs: number, enabled: boolean, holdMs = 1600): boolean {
  return enabled && dwell >= 1 && armedForMs >= holdMs;
}
