import { useEffect, useRef } from 'react';
import type { SignalFrame } from '@tideline/protocol';
import { dwellStep } from '@tideline/signal-engine';
import { phaseFromLevel } from './reading';

interface Options {
  /** Off when the screen has nothing dwellable yet. */
  enabled?: boolean;
  /** What to do when a blink lands on an armed control. */
  onCommit: (el: HTMLElement) => void;
  /** Ring fill time; matches the reader's default dwell. */
  fillMs?: number;
}

/**
 * The reader's dwell grammar for setup screens: while breath signals flow,
 * the control nearest the middle of the container fills its ring during a
 * steady breath, drains on an inhale, and a blink activates it once full.
 * Mark controls with `data-tide-target` and the `tide-target` class.
 */
export function useDwellTargets(
  rootRef: React.RefObject<HTMLElement | null>,
  frameRef: React.RefObject<SignalFrame | null>,
  { enabled = true, onCommit, fillMs = 900 }: Options,
): void {
  const commitRef = useRef(onCommit);
  commitRef.current = onCommit;

  useEffect(() => {
    if (!enabled) return;
    let raf = 0;
    let dwell = 0;
    let focused: HTMLElement | null = null;
    let armed = false;
    let lastLevel = 0.5;
    let prevBlink = false;
    let last = performance.now();

    const clear = (el: HTMLElement | null) => {
      el?.classList.remove('is-focused', 'is-armed');
      el?.style.setProperty('--dwell', '0');
    };

    const loop = (now: number) => {
      const dt = Math.min(120, now - last);
      last = now;
      const root = rootRef.current;
      if (root) {
        // The nearest visible control to the container's middle is the target.
        const rect = root.getBoundingClientRect();
        const center = (rect.top + rect.bottom) / 2;
        let next: HTMLElement | null = null;
        let best = Infinity;
        for (const el of root.querySelectorAll<HTMLElement>('[data-tide-target]')) {
          const r = el.getBoundingClientRect();
          if (r.width === 0 && r.height === 0) continue;
          const d = Math.abs(r.top + r.height / 2 - center);
          if (d < best) {
            best = d;
            next = el;
          }
        }
        if (next !== focused) {
          clear(focused);
          focused = next;
          next?.classList.add('is-focused');
          dwell = 0;
          armed = false;
        }

        const frame = frameRef.current;
        const level = frame?.breath.chest ?? 0.5;
        const phase = phaseFromLevel(lastLevel, level);
        lastLevel = level;
        const stable = !!focused && !!frame && frame.face.present && frame.quality.level !== 'poor';
        dwell = dwellStep(dwell, dt, { stable, phase }, { fillMs });
        if (focused) {
          focused.style.setProperty('--dwell', dwell.toFixed(3));
          const isArmed = dwell >= 1;
          if (isArmed !== armed) {
            armed = isArmed;
            focused.classList.toggle('is-armed', isArmed);
          }
        }

        const blink = !!frame?.face.blink;
        if (blink && !prevBlink && armed && focused) {
          commitRef.current(focused);
          dwell = 0;
          armed = false;
          focused.classList.remove('is-armed');
        }
        prevBlink = blink;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      clear(focused);
    };
  }, [rootRef, frameRef, enabled, fillMs]);
}
