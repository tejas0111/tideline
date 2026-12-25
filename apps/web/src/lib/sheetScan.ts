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
}

export interface SheetScanInput {
  count: number;
  level: number;
  blink: boolean;
  dwellOnly: boolean;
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

export const initialSheetScan: SheetScanState = {
  index: 0,
  dwell: 0,
  armed: false,
  armedSince: null,
  prevLevel: 0.5,
  prevPhase: 'hold',
  prevBlink: false,
  movedAt: -10_000,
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
  const exhaleDone = state.prevPhase === 'exhale' && phase !== 'exhale';
  const moved = exhaleDone && input.count > 1;
  const index = moved ? cycleIndex(state.index, input.count) : state.index;
  const movedAt = moved ? now : state.movedAt;

  // Once armed, the ring stays armed until the choice, a move or an inhale.
  let dwell = moved ? 0 : state.dwell;
  let armed = moved ? false : state.armed;
  let armedSince = moved ? null : state.armedSince;

  if (input.count > 0) {
    const stable = now - movedAt >= SETTLE_MS;
    if (!(stable && armed)) {
      dwell = dwellStep(dwell, dtMs, { stable, phase }, { fillMs: input.fillMs ?? 900 });
    }
    if (dwell >= 1 && armedSince === null) armedSince = now;
    if (dwell < 1) armedSince = null;
    armed = dwell >= 1;
  }

  const settled = now - movedAt >= SETTLE_MS;
  const blinkEdge = input.blink && !state.prevBlink;
  const dwellOnlyCommit = dwellCommitReady(
    dwell,
    armedSince ? now - armedSince : 0,
    input.dwellOnly,
    DWELL_ONLY_HOLD_MS,
  );
  const commit = input.count > 0 && settled && armed && (blinkEdge || dwellOnlyCommit);
  if (commit) {
    dwell = 0;
    armed = false;
    armedSince = null;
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
    moved,
    commit,
  };
}
