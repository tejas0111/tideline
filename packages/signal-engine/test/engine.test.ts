import { describe, expect, it } from 'vitest';
import type { SignalFrame, QualityLevel } from '@tideline/protocol';
import { TideEngine, pickFocusTarget, type Calibration, type TideEvent } from '../src/index';

const calibration: Calibration = {
  breathFloor: 0,
  breathCeil: 1000,
  neutral: 500,
  blinkMs: 250,
  completedAt: 1,
};

function f(
  t: number,
  o: {
    level?: number;
    blink?: boolean;
    expression?: string | null;
    present?: boolean;
    quality?: QualityLevel;
    talking?: boolean;
  } = {},
): SignalFrame {
  const level = o.level ?? 0.5;
  return {
    t,
    source: 'synthetic',
    breath: { chest: level * 1000, abdomen: null, rate: 14, confidence: 0.9 },
    face: {
      present: o.present ?? true,
      blink: o.blink ?? false,
      talking: o.talking ?? false,
      expression: o.expression ?? null,
      confidence: 0.9,
    },
    cardio: { pulse: 68, hrvRmssd: 42, hrvStable: true },
    quality: { level: o.quality ?? 'good', hint: null },
  };
}

function makeEngine(): TideEngine {
  const e = new TideEngine();
  e.setCalibration(calibration);
  return e;
}

/** Feed a linear breath ramp and return the last output plus every event. */
function ramp(engine: TideEngine, startMs: number, from: number, to: number, ms: number) {
  const step = 1000 / 30;
  const events: TideEvent[] = [];
  let out = engine.push(f(startMs, { level: from }));
  events.push(...out.events);
  const n = Math.max(1, Math.round(ms / step));
  for (let i = 1; i <= n; i++) {
    out = engine.push(f(startMs + i * step, { level: from + ((to - from) * i) / n }));
    events.push(...out.events);
  }
  return { out, events, endMs: startMs + n * step };
}

function hold(engine: TideEngine, startMs: number, level: number, ms: number, extra: Parameters<typeof f>[1] = {}) {
  const step = 1000 / 30;
  const events: TideEvent[] = [];
  let out = engine.push(f(startMs, { level, ...extra }));
  events.push(...out.events);
  const n = Math.max(1, Math.round(ms / step));
  for (let i = 1; i <= n; i++) {
    out = engine.push(f(startMs + i * step, { level, ...extra }));
    events.push(...out.events);
  }
  return { out, events, endMs: startMs + n * step };
}

describe('breath → scroll', () => {
  it('scrolls forward on an exhale', () => {
    const e = makeEngine();
    const { out } = ramp(e, 0, 0.95, 0.45, 1000);
    expect(out.breathPhase).toBe('exhale');
    expect(out.scrollVelocity).toBeGreaterThan(0.05);
  });

  it('a deeper exhale scrolls faster than a shallow one', () => {
    const shallow = makeEngine();
    const deep = makeEngine();
    const a = ramp(shallow, 0, 0.9, 0.7, 800).out.scrollVelocity;
    const b = ramp(deep, 0, 0.9, 0.3, 800).out.scrollVelocity;
    expect(b).toBeGreaterThan(a);
  });

  it('never scrolls forward while inhaling', () => {
    const e = makeEngine();
    const { out } = ramp(e, 0, 0.35, 0.95, 900);
    expect(out.breathPhase).toBe('inhale');
    expect(out.scrollVelocity).toBeLessThanOrEqual(0.02);
  });

  it('does not rewind on a normal inhale, only on a deliberately held deep one', () => {
    const normal = makeEngine();
    const r = ramp(normal, 0, 0.35, 0.95, 900);
    expect(r.out.scrollVelocity).toBeGreaterThanOrEqual(-0.01);

    const deliberate = makeEngine();
    const up = ramp(deliberate, 0, 0.35, 0.98, 500);
    const held = hold(deliberate, up.endMs + 30, 0.98, 1200);
    expect(held.out.scrollVelocity).toBeLessThan(-0.01);
  });

  it('settles to a stop when the breath is held', () => {
    const e = makeEngine();
    const r = ramp(e, 0, 0.95, 0.5, 700);
    const h = hold(e, r.endMs + 40, 0.5, 1000);
    expect(Math.abs(h.out.scrollVelocity)).toBeLessThan(0.05);
  });

  it('does not move without a face', () => {
    const e = makeEngine();
    const r = ramp(e, 0, 0.95, 0.3, 700);
    const h = hold(e, r.endMs + 40, 0.3, 400, { present: false });
    expect(h.out.scrollVelocity).toBe(0);
  });

  it('inverts direction when asked', () => {
    const e = new TideEngine({ invert: true });
    e.setCalibration(calibration);
    const r = ramp(e, 0, 0.95, 0.4, 800);
    expect(r.out.scrollVelocity).toBeLessThan(-0.02);
  });

  it('stays finite on out-of-order or huge timestamps', () => {
    const e = makeEngine();
    e.push(f(1000, { level: 0.8 }));
    const back = e.push(f(500, { level: 0.4 }));
    const jump = e.push(f(9000, { level: 0.2 }));
    for (const out of [back, jump]) {
      expect(Number.isFinite(out.scrollVelocity)).toBe(true);
      expect(Number.isFinite(out.diagnostics.slope)).toBe(true);
      expect(Number.isFinite(out.breathLevel)).toBe(true);
    }
  });
});

describe('blink classification', () => {
  it('emits a single blink after the confirmation window', () => {
    const e = makeEngine();
    let t = hold(e, 0, 0.5, 300, { blink: true }).endMs;
    let out = e.push(f(t + 30, { blink: false }));
    expect(out.events.filter((x) => x.type === 'blink')).toHaveLength(0);
    const later = hold(e, t + 60, 0.5, 900);
    expect(later.events.some((x) => x.type === 'blink' && x.kind === 'single')).toBe(true);
  });

  it('turns two quick blinks into a double, not two singles', () => {
    const e = makeEngine();
    let t = hold(e, 0, 0.5, 150, { blink: true }).endMs;
    t = hold(e, t + 30, 0.5, 180, { blink: false }).endMs;
    t = hold(e, t + 30, 0.5, 150, { blink: true }).endMs;
    const r = hold(e, t + 30, 0.5, 500, { blink: false });
    const blinks = r.events.filter((x) => x.type === 'blink');
    expect(blinks.some((x) => x.type === 'blink' && x.kind === 'double')).toBe(true);
    expect(blinks.some((x) => x.type === 'blink' && x.kind === 'single')).toBe(false);
  });

  it('a long blink is a long blink', () => {
    const e = makeEngine();
    const t = hold(e, 0, 0.5, 1000, { blink: true }).endMs;
    const r = hold(e, t + 30, 0.5, 100, { blink: false });
    expect(r.events.some((x) => x.type === 'blink' && x.kind === 'long')).toBe(true);
  });

  it('does not confirm a single while a second blink is still closed', () => {
    const e = makeEngine();
    let t = hold(e, 0, 0.5, 200, { blink: true }).endMs;
    t = hold(e, t + 30, 0.5, 120, { blink: false }).endMs;
    t = hold(e, t + 30, 0.5, 900, { blink: true }).endMs;
    const r = hold(e, t + 30, 0.5, 200, { blink: false });
    expect(r.events.some((x) => x.type === 'blink' && x.kind === 'single')).toBe(false);
    expect(r.events.some((x) => x.type === 'blink' && x.kind === 'long')).toBe(true);
  });

  it('honors blink options when no calibration is set', () => {
    const e = new TideEngine({ longBlinkMs: 1200 });
    const t = hold(e, 0, 0.5, 900, { blink: true }).endMs;
    const r = hold(e, t + 30, 0.5, 100, { blink: false });
    expect(r.events.some((x) => x.type === 'blink' && x.kind === 'long')).toBe(false);
  });

  it('adapts blink thresholds to the calibrated blink', () => {
    const e = makeEngine();
    e.setCalibration({ ...calibration, blinkMs: 500 });
    const t = hold(e, 0, 0.5, 900, { blink: true }).endMs;
    const r = hold(e, t + 30, 0.5, 100, { blink: false });
    // 930 ms is a normal blink for a 500 ms blinker, not a long one.
    expect(r.events.some((x) => x.type === 'blink' && x.kind === 'long')).toBe(false);
  });

  it('drops a pending single when the user looks away', () => {
    const e = makeEngine();
    const t = hold(e, 0, 0.5, 200, { blink: true }).endMs;
    const away = hold(e, t + 30, 0.5, 1200, { present: false });
    const back = hold(e, away.endMs + 30, 0.5, 600);
    expect([...away.events, ...back.events].some((x) => x.type === 'blink')).toBe(false);
  });

  it('does not misread a packet gap as a long blink', () => {
    const e = makeEngine();
    hold(e, 0, 0.5, 100, { blink: true });
    const r = hold(e, 700, 0.5, 250, { blink: false });
    expect(r.events.filter((x) => x.type === 'blink')).toHaveLength(0);
  });

  it('does not undo while the page is moving', () => {
    const e = makeEngine();
    const events: TideEvent[] = [];
    const step = 1000 / 30;
    // Continuous fast exhale: two blinks and a smile happen mid-motion.
    for (let i = 0; i < 60; i++) {
      const t = i * step;
      const level = Math.max(0.15, 0.95 - t / 2200);
      const blink = (t >= 400 && t < 550) || (t >= 800 && t < 950);
      const expression = t >= 500 && t < 750 ? 'smile' : 'neutral';
      const out = e.push(f(t, { level, blink, expression }));
      events.push(...out.events);
    }
    expect(events.some((x) => x.type === 'blink' && x.kind === 'double')).toBe(false);
    expect(events.some((x) => x.type === 'smile')).toBe(false);
  });

  it('ignores blinks in poor quality', () => {
    const e = makeEngine();
    const t = hold(e, 0, 0.5, 300, { blink: true, quality: 'poor' }).endMs;
    const r = hold(e, t + 30, 0.5, 500, { quality: 'poor' });
    expect(r.events.filter((x) => x.type === 'blink')).toHaveLength(0);
  });
});

describe('smile → back', () => {
  it('fires once and respects the refractory window', () => {
    const e = makeEngine();
    const first = hold(e, 0, 0.5, 250, { expression: 'smile' });
    expect(first.events.filter((x) => x.type === 'smile')).toHaveLength(1);
    const r = hold(e, first.endMs + 30, 0.5, 300, { expression: 'smile' });
    expect(r.events.filter((x) => x.type === 'smile')).toHaveLength(0);
  });

  it('does not fire while talking (a smile is part of speech) or paused', () => {
    const e = makeEngine();
    const talking = hold(e, 0, 0.5, 300, { expression: 'smile', talking: true });
    expect(talking.events.filter((x) => x.type === 'smile')).toHaveLength(0);
    const paused = makeEngine();
    paused.setPaused(true);
    const p = hold(paused, 0, 0.5, 300, { expression: 'smile' });
    expect(p.events.filter((x) => x.type === 'smile')).toHaveLength(0);
    const ok = hold(e, talking.endMs + 2200, 0.5, 300, { expression: 'smile' });
    expect(ok.events.filter((x) => x.type === 'smile')).toHaveLength(1);
  });
});

describe('presence', () => {
  it('pauses after looking away and resumes when back', () => {
    const e = makeEngine();
    const away = hold(e, 0, 0.5, 1200, { present: false });
    expect(away.out.paused).toBe(true);
    expect(away.events.some((x) => x.type === 'pause')).toBe(true);
    const back = hold(e, away.endMs + 30, 0.5, 700, { present: true });
    expect(back.out.paused).toBe(false);
    expect(back.events.some((x) => x.type === 'resume')).toBe(true);
  });
});

describe('diagnostics', () => {
  it('reports the gate that stopped an action', () => {
    const e = makeEngine();
    expect(e.push(f(0, { present: false })).diagnostics.gate).toBe('no-face');
    expect(e.push(f(40, { quality: 'poor' })).diagnostics.gate).toBe('poor-quality');
    expect(e.push(f(80, { talking: true })).diagnostics.gate).toBe('talking');
    expect(e.push(f(120)).diagnostics.gate).toBe('ok');
    e.setPaused(true);
    expect(e.push(f(160)).diagnostics.gate).toBe('paused');
  });

  it('exposes the decision chain for a frame', () => {
    const e = makeEngine();
    const { out } = ramp(e, 0, 0.95, 0.4, 600);
    expect(out.diagnostics.slope).toBeLessThan(0);
    expect(out.diagnostics.targetVelocity).toBeGreaterThan(0);
    expect(out.diagnostics.lastBlinkMs).toBeNull();
  });
});

describe('focus ladder', () => {
  const targets = [
    { id: 'a', top: 100, height: 40 },
    { id: 'b', top: 300, height: 40 },
    { id: 'c', top: 500, height: 40 },
  ];

  it('picks the target nearest the band', () => {
    expect(pickFocusTarget(targets, { top: 280, bottom: 380 })).toBe('b');
  });

  it('keeps the current target until another is clearly closer (hysteresis)', () => {
    expect(pickFocusTarget(targets, { top: 320, bottom: 420 }, 'b', 80)).toBe('b');
    expect(pickFocusTarget(targets, { top: 480, bottom: 580 }, 'b', 80)).toBe('c');
  });

  it('returns null when nothing is in the band', () => {
    expect(pickFocusTarget(targets, { top: 700, bottom: 800 })).toBeNull();
  });

  it('still reaches the last target when the page cannot scroll further', () => {
    expect(pickFocusTarget(targets, { top: 204, bottom: 391 })).toBe('b');
    expect(pickFocusTarget([{ id: 'last', top: 398, height: 20 }], { top: 204, bottom: 391 })).toBe('last');
  });
});

describe('missing breath traces', () => {
  it('does not manufacture an exhale or motion from a dropped trace', () => {
    const e = new TideEngine();
    e.setCalibration(calibration);
    let out = e.push(f(0, { level: 0.6 }));
    for (let i = 1; i <= 6; i++) out = e.push(f(i * 100, { level: 0.6 }));
    // Both traces missing for several frames: the level must hold, not collapse.
    const blank: SignalFrame = { ...f(700), breath: { chest: null, abdomen: null, rate: 14, confidence: 0 } };
    for (let i = 0; i < 6; i++) out = e.push({ ...blank, t: 700 + i * 100 });
    expect(out.breathPhase).not.toBe('exhale');
    expect(out.scrollVelocity).toBeLessThanOrEqual(0.05);
    expect(out.breathLevel).toBeGreaterThan(0.4);
  });
});
