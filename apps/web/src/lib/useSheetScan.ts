import { useEffect } from 'react';
import type { SignalFrame } from '@tideline/protocol';
import { initialSheetScan, sheetScanStep } from './sheetScan';

interface Options {
  /** True while one of the reader's sheets (settings, add text, signal detail) is open. */
  active: boolean;
  frameRef: React.RefObject<SignalFrame | null>;
  dwellMs: number;
  dwellOnly: boolean;
  reduceMotion: boolean;
}

/**
 * Breath scan for the reader's sheets: one completed exhale moves to the next
 * control (in DOM order), a steady breath arms the ring, and a blink picks it.
 * The focused control scrolls into view, so a long settings sheet is usable
 * hands-free instead of only exposing whatever sits nearest the middle.
 */
export function useSheetScan({ active, frameRef, dwellMs, dwellOnly, reduceMotion }: Options): void {
  useEffect(() => {
    if (!active) return;
    const dialog = document.querySelector<HTMLElement>('[data-sheet]');
    if (!dialog) return;
    let state = { ...initialSheetScan, movedAt: performance.now() - 10_000 };
    let targets: HTMLElement[] = [];
    let current: HTMLElement | null = null;
    let raf = 0;
    let last = performance.now();

    const paint = () => {
      for (const t of targets) {
        const focused = t === current;
        t.classList.toggle('is-focused', focused);
        if (!focused) {
          t.classList.remove('is-armed');
          t.style.setProperty('--dwell', '0');
        }
      }
      if (current) {
        current.style.setProperty('--dwell', state.dwell.toFixed(3));
        current.classList.toggle('is-armed', state.armed);
      }
    };

    const loop = (now: number) => {
      const dt = Math.min(120, now - last);
      last = now;
      targets = Array.from(dialog.querySelectorAll<HTMLElement>('[data-tide-target]')).filter(
        (n) => n.getClientRects().length > 0,
      );
      const frame = frameRef.current;
      const level = frame?.breath.chest ?? state.prevLevel;
      const blink = !!frame?.face.blink;
      const next = sheetScanStep(state, dt, now, {
        count: targets.length,
        level,
        blink,
        dwellOnly,
        fillMs: dwellMs,
      });
      const moved = next.moved;
      const commit = next.commit;
      state = next;
      current = targets[state.index] ?? null;
      if (moved && current) {
        current.scrollIntoView({ block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' });
      }
      if (commit && current) {
        const target = current;
        state = { ...state, dwell: 0, armed: false, armedSince: null, movedAt: now };
        target.click();
      }
      paint();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      for (const t of targets) {
        t.classList.remove('is-focused', 'is-armed');
        t.style.setProperty('--dwell', '0');
      }
    };
  }, [active, frameRef, dwellMs, dwellOnly, reduceMotion]);
}
