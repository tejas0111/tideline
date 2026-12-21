import type { FocusBand, FocusTarget } from './types';

/**
 * Picks the next focusable target for the reading band.
 * Hysteresis keeps the current target until another is clearly closer, which
 * stops the ring flickering between two links while the page drifts.
 */
export function pickFocusTarget(
  targets: FocusTarget[],
  band: FocusBand,
  currentId?: string | null,
  hysteresis = 60,
): string | null {
  if (targets.length === 0) return null;
  const center = (band.top + band.bottom) / 2;
  let inBand = targets.filter((x) => x.top + x.height >= band.top && x.top <= band.bottom);
  if (inBand.length === 0) {
    // Near the end of a page there may be no way to bring a target into the
    // band. Fall back to the nearest one within a short distance so links at
    // the bottom of the article stay reachable.
    inBand = targets.filter((x) => Math.abs(x.top + x.height / 2 - center) <= 220);
    if (inBand.length === 0) return null;
  }
  const dist = (x: FocusTarget) => Math.abs(x.top + x.height / 2 - center);
  let best = inBand[0]!;
  for (const x of inBand) if (dist(x) < dist(best)) best = x;
  if (currentId) {
    const cur = inBand.find((x) => x.id === currentId);
    if (cur && dist(cur) <= dist(best) + hysteresis) return cur.id;
  }
  return best.id;
}
