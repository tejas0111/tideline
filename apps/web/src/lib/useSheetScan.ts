import { useEffect, useRef } from 'react';
import type { SignalFrame } from '@tideline/protocol';
import { initialSheetScan, sheetScanStep } from './sheetScan';

interface Options {
  /** True while one of the reader's sheets (settings, signal detail) is open. */
  active: boolean;
  frameRef: React.RefObject<SignalFrame | null>;
  dwellMs: number;
  dwellOnly: boolean;
  reduceMotion: boolean;
  /** Called after a blink or dwell committed a sheet control. */
  onCommit?: () => void;
}

/**
 * Breath scan for the reader's sheets: one completed exhale moves to the next
 * control (in DOM order), a steady breath arms the ring, and a blink picks it.
 * The focused control scrolls into view, so a long settings sheet is usable
 * hands-free instead of only exposing whatever sits nearest the middle.
 */
export function useSheetScan({
  active,
  frameRef,
  dwellMs,
  dwellOnly,
  reduceMotion,
  onCommit,
}: Options): void {
  // Read the settings through refs: changing a setting must not restart the
  // scan at the first control.
  const config = useRef({ dwellMs, dwellOnly, reduceMotion, onCommit });
  config.current = { dwellMs, dwellOnly, reduceMotion, onCommit };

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
      const usable = !!frame && frame.face.present && frame.quality.level !== 'poor';
      const level = usable ? (frame?.breath.chest ?? state.prevLevel) : state.prevLevel;
      const blink = usable && !!frame?.face.blink;
      const { dwellMs: fillMs, dwellOnly: only, reduceMotion: calm, onCommit: committed } = config.current;
      const next = sheetScanStep(state, dt, now, {
        count: targets.length,
        level,
        blink,
        dwellOnly: only,
        usable,
        fillMs,
      });
      const moved = next.moved;
      const commit = next.commit;
      const wasBlink = commit && blink;
      state = next;
      current = targets[state.index] ?? null;
      if (moved && current) {
        current.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' });
      }
      if (commit && current) {
        const target = current;
        state = { ...state, dwell: 0, armed: false, armedSince: null, movedAt: now };
        target.click();
        if (wasBlink) committed?.();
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
  }, [active, frameRef]);
}
