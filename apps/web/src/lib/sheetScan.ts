import { dwellCommitReady, dwellStep } from '@tideline/signal-engine';
import { cycleIndex, phaseFromLevel } from './reading';

export interface SheetScanState {
  index: number;
  dwell: number;
  armed: boolean;
  armedSince: number | null;
  prevLevel: number;
  prevPhase: 'inhale' | 'exhale' | 'hold';
  prevBlink: boolean;
  movedAt: number;
  /** Consecutive time spent exhaling; one noisy sample must not count as a breath. */
  exhaleMs: number;
  /** After a commit, nothing can arm or commit again until this time. */
  cooldownUntil: number;
}

export interface SheetScanInput {
  count: number;
  level: number;
  blink: boolean;
  dwellOnly: boolean;
  /** Face present and signal quality usable. */
  usable: boolean;
  fillMs?: number;
}

export interface SheetScanResult extends SheetScanState {
  moved: boolean;
  commit: boolean;
}

/** How long a dwell-only user must hold still before a sheet choice commits. */
const DWELL_ONLY_HOLD_MS = 2500;
/** Reflex guard after the scan moves to a new control. */
const SETTLE_MS = 800;
/** An exhale must last at least this long to advance the scan (noise guard). */
const MIN_EXHALE_MS = 250;
/** Quiet period after a commit, so a checkbox cannot toggle itself repeatedly. */
const COMMIT_COOLDOWN_MS = 2500;

export const initialSheetScan: SheetScanState = {
  index: 0,
  dwell: 0,
  armed: false,
  armedSince: null,
  prevLevel: 0.5,
  prevPhase: 'hold',
  prevBlink: false,
  movedAt: -10_000,
  exhaleMs: 0,
  cooldownUntil: -10_000,
};

/**
 * One tick of the breath scan inside an open sheet. One completed exhale moves
 * to the next control; a steady breath arms the ring; a blink commits it (or a
 * deliberate hold in dwell-only mode). Pure so the interaction model is testable
 * without a camera.
 */
export function sheetScanStep(
  state: SheetScanState,
  dtMs: number,
  now: number,
  input: SheetScanInput,
): SheetScanResult {
  const phase = phaseFromLevel(state.prevLevel, input.level);
  const exhaleMs = phase === 'exhale' ? state.exhaleMs + dtMs : 0;
  const exhaleDone = state.prevPhase === 'exhale' && phase !== 'exhale' && state.exhaleMs >= MIN_EXHALE_MS;
  const cooling = now < state.cooldownUntil;
  const moved = exhaleDone && input.count > 1 && !cooling;
  const index = moved ? cycleIndex(state.index, input.count) : state.index;
  const movedAt = moved ? now : state.movedAt;

  // Once armed, the ring stays armed until the choice, a move, a lost signal
  // or an inhale - so an ordinary breath cannot keep a control primed.
  let dwell = moved ? 0 : state.dwell;
  let armed = moved ? false : state.armed;
  let armedSince = moved ? null : state.armedSince;

  if (input.count > 0) {
    const settled = now - movedAt >= SETTLE_MS && !cooling && input.usable;
    // An inhale always pulls the ring back, even when it was armed.
    if (!(settled && armed && phase !== 'inhale')) {
      dwell = dwellStep(dwell, dtMs, { stable: settled, phase }, { fillMs: input.fillMs ?? 900 });
    }
    if (dwell >= 1 && armedSince === null) armedSince = now;
    if (dwell < 1) armedSince = null;
    armed = dwell >= 1;
  }

  const settled = now - movedAt >= SETTLE_MS && !cooling && input.usable;
  const blinkEdge = input.blink && !state.prevBlink;
  const dwellOnlyCommit = dwellCommitReady(
    dwell,
    armedSince ? now - armedSince : 0,
    input.dwellOnly,
    DWELL_ONLY_HOLD_MS,
  );
  const commit = input.count > 0 && settled && armed && (blinkEdge || dwellOnlyCommit);
  let cooldownUntil = state.cooldownUntil;
  if (commit) {
    dwell = 0;
    armed = false;
    armedSince = null;
    cooldownUntil = now + COMMIT_COOLDOWN_MS;
  }

  return {
    index,
    dwell,
    armed,
    armedSince,
    prevLevel: input.level,
    prevPhase: phase,
    prevBlink: input.blink,
    movedAt,
    exhaleMs,
    cooldownUntil,
    moved,
    commit,
  };
}
