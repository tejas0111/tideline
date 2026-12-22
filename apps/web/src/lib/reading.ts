export const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** Convert engine velocity (-1..1) into pixels for this frame. */
export function velocityToPixels(v: number, dtMs: number, maxPxPerSecond = 260): number {
  return v * maxPxPerSecond * (dtMs / 1000);
}

/** 0..1 reading progress of a scroll container. */
export function readingProgress(scrollTop: number, scrollHeight: number, clientHeight: number): number {
  const max = scrollHeight - clientHeight;
  if (max <= 0) return 0;
  return clamp(scrollTop / max, 0, 1);
}

/** The horizontal band of the viewport used to decide which link is next. */
export function focusBand(rect: { top: number; height: number }): { top: number; bottom: number } {
  return { top: rect.top + rect.height * 0.22, bottom: rect.top + rect.height * 0.5 };
}

export function formatClock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

/** Next index in a scan menu of `count` items, wrapping around. */
export function cycleIndex(i: number, count: number): number {
  if (count <= 0) return 0;
  return (i + 1) % count;
}

/**
 * Infer the breath phase from the raw chest level: the protocol carries the
 * level, not a phase, so the direction of travel is the honest signal.
 */
export function phaseFromLevel(prev: number, next: number, deadband = 0.01): 'inhale' | 'exhale' | 'hold' {
  const delta = next - prev;
  if (delta > deadband) return 'inhale';
  if (delta < -deadband) return 'exhale';
  return 'hold';
}

/** One breath, one nudge: the low-effort alternative to continuous scrolling. */
export function advanceStep(target: number, max: number, stepPx: number, lines = 3): number {
  return Math.min(max, Math.max(0, target + stepPx * lines));
}

/** Split readable text into speakable chunks without cutting mid-sentence. */
export function chunkText(text: string, max = 220): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const sentences = clean.match(/[^.!?]+[.!?]+|[^.!?]+$/g) ?? [clean];
  const chunks: string[] = [];
  let current = '';
  for (const raw of sentences) {
    const sentence = raw.trim();
    if (!sentence) continue;
    if (current && `${current} ${sentence}`.length > max) {
      chunks.push(current);
      current = sentence;
    } else {
      current = current ? `${current} ${sentence}` : sentence;
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

export interface ReaderSettings {
  textScale: number;
  sensitivity: number;
  invert: boolean;
  reduceMotion: boolean;
  highContrast: boolean;
  undoGestures: boolean;
  dwellOnly: boolean;
  /** How long the ring must be held steady before a blink commits. */
  dwellMs: number;
  /** Continuous breath scrolling, or one nudge per completed exhale. */
  scrollMode: 'continuous' | 'step';
}

export const defaultSettings: ReaderSettings = {
  textScale: 1,
  sensitivity: 1,
  invert: false,
  reduceMotion: false,
  highContrast: false,
  undoGestures: false,
  dwellOnly: false,
  dwellMs: 900,
  scrollMode: 'continuous',
};

const KEY = 'tideline.settings.v1';

export function loadSettings(): ReaderSettings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...defaultSettings };
    return { ...defaultSettings, ...(JSON.parse(raw) as Partial<ReaderSettings>) };
  } catch {
    return { ...defaultSettings };
  }
}

export function saveSettings(s: ReaderSettings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // Settings are a convenience; a blocked storage API must never break reading.
  }
}
