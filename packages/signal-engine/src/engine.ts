import type { QualitySample, SignalFrame } from '@tideline/protocol';
import {
  defaultCalibration,
  type BreathPhase,
  type Calibration,
  type EngineOptions,
  type EngineOutput,
  type GateReason,
  type TideEvent,
} from './types';

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

interface BreathPoint {
  t: number;
  level: number;
}

/**
 * Pure gesture state machine. Feed it SignalFrames at whatever rate they
 * arrive; it returns scroll velocity and discrete events. It never touches the
 * DOM, the camera or storage, which is what makes every rule testable.
 */
export class TideEngine {
  private calibration: Calibration = { ...defaultCalibration };
  private blinkProfile = { minBlinkMs: 60, maxBlinkMs: 1500, longBlinkMs: 800, doubleGapMs: 650 };
  private readonly opts: Required<EngineOptions>;
  private breath: BreathPoint[] = [];
  private autoMin = Infinity;
  private autoMax = -Infinity;
  private lastT = 0;
  private hasFrame = false;
  private velocity = 0;
  private lastLevel = 0.5;

  private blinkActive = false;
  private blinkStart = 0;
  private pendingSingleAt: number | null = null;

  private smileFrames = 0;
  private neutralFrames = 0;
  private smileLatched = false;
  private lastSmileAt = -Infinity;

  private awaySince: number | null = null;
  private presentSince: number | null = null;
  private pausedByAway = false;
  private pausedManual = false;
  private breakSuggested = false;
  private deepInhaleMs = 0;
  private targetVelocity = 0;
  private lastBlinkMs: number | null = null;
  private lastGate: GateReason = 'ok';

  constructor(options: EngineOptions = {}) {
    this.opts = {
      sensitivity: options.sensitivity ?? 1,
      invert: options.invert ?? false,
      rewind: options.rewind ?? 0.35,
      singleBlinkDelayMs: options.singleBlinkDelayMs ?? 700,
      doubleBlinkGapMs: options.doubleBlinkGapMs ?? 650,
      longBlinkMs: options.longBlinkMs ?? 800,
      minBlinkMs: options.minBlinkMs ?? 60,
      maxBlinkMs: options.maxBlinkMs ?? 1500,
      smileRefractoryMs: options.smileRefractoryMs ?? 2000,
      pauseAfterAwayMs: options.pauseAfterAwayMs ?? 800,
      resumeAfterPresentMs: options.resumeAfterPresentMs ?? 500,
      breakAfterMs: options.breakAfterMs ?? 20 * 60 * 1000,
    };
    this.blinkProfile = {
      minBlinkMs: this.opts.minBlinkMs,
      maxBlinkMs: this.opts.maxBlinkMs,
      longBlinkMs: this.opts.longBlinkMs,
      doubleGapMs: this.opts.doubleBlinkGapMs,
    };
  }

  setCalibration(calibration: Calibration): void {
    this.calibration = calibration;
    // The measured blink is not decoration: a slow blinker gets wider windows
    // and a longer "long blink" so their deliberate gestures are not rejected.
    if (calibration.completedAt !== null && calibration.blinkMs > 0) {
      const b = calibration.blinkMs;
      this.blinkProfile = {
        minBlinkMs: Math.max(30, b * 0.35),
        maxBlinkMs: Math.max(1500, b * 6),
        longBlinkMs: Math.max(500, b * 2.8),
        doubleGapMs: Math.max(350, b * 2.2),
      };
    }
  }

  getCalibration(): Calibration {
    return this.calibration;
  }

  setPaused(paused: boolean): TideEvent[] {
    if (paused === this.pausedManual) return [];
    this.pausedManual = paused;
    return [paused ? { type: 'pause', reason: 'manual', t: this.lastT } : { type: 'resume', t: this.lastT }];
  }

  get paused(): boolean {
    return this.pausedByAway || this.pausedManual;
  }

  /** Normalized breath level for the current raw frame, using calibration or auto-range. */
  normalize(raw: number): number {
    if (this.calibration.completedAt !== null) {
      const span = Math.max(1e-6, this.calibration.breathCeil - this.calibration.breathFloor);
      return clamp((raw - this.calibration.breathFloor) / span, 0, 1);
    }
    this.autoMin = Math.min(this.autoMin, raw);
    this.autoMax = Math.max(this.autoMax, raw);
    const span = Math.max(1e-6, this.autoMax - this.autoMin);
    return clamp((raw - this.autoMin) / span, 0, 1);
  }

  push(frame: SignalFrame): EngineOutput {
    const events: TideEvent[] = [];
    const t = frame.t;
    const rawDt = this.hasFrame ? Math.max(0, t - this.lastT) : 33;
    const dt = clamp(rawDt, 0, 200);
    this.lastT = t;
    this.hasFrame = true;

    const present = frame.face.present;
    const quality: QualitySample = frame.quality;
    // A dropped trace is not a breath. Re-normalizing the already-normalized
    // last level would collapse it toward 0 and fabricate an exhale, so hold
    // the last level and let the slope window age out to 'hold'.
    const raw = frame.breath.chest ?? frame.breath.abdomen;
    const level = raw === null || raw === undefined ? this.lastLevel : this.normalize(raw);
    this.lastLevel = level;

    if (raw !== null && raw !== undefined) this.breath.push({ t, level });
    while (this.breath.length > 2 && t - this.breath[0]!.t > 600) this.breath.shift();

    const slope = this.slope(); // level per second
    const phase: BreathPhase = !present || quality.level === 'poor'
      ? 'hold'
      : slope > 0.05
        ? 'inhale'
        : slope < -0.05
          ? 'exhale'
          : 'hold';

    let target = 0;
    if (present && quality.level !== 'poor' && !this.paused) {
      const depth = phase === 'exhale' ? clamp(1 - level, 0, 1) : phase === 'inhale' ? clamp(level, 0, 1) : 0;
      if (level > 0.9 && phase !== 'exhale') this.deepInhaleMs += dt;
      else this.deepInhaleMs = 0;
      if (phase === 'exhale') target = depth;
      else if (this.deepInhaleMs > 700) {
        // Rewind only on a deliberate, held full inhale - never on every cycle.
        target = -clamp((level - 0.65) / 0.35, 0, 1) * this.opts.rewind;
      }
      target *= this.opts.sensitivity;
      if (this.opts.invert) target = -target;
      if (frame.face.talking) target = 0;
    }
    const alpha = 1 - Math.exp(-dt / 120);
    this.velocity += (target - this.velocity) * alpha;
    if (Math.abs(this.velocity) < 0.003) this.velocity = 0;
    this.targetVelocity = target;
    // Safety: if we cannot see a usable face, or the user paused, stop now.
    if (!present || quality.level === 'poor' || this.paused) this.velocity = 0;
    this.lastGate = !present
      ? 'no-face'
      : quality.level === 'poor'
        ? 'poor-quality'
        : this.paused
          ? 'paused'
          : frame.face.talking
            ? 'talking'
            : 'ok';

    // Blink classification, gated on a usable signal.
    // A packet gap makes blink duration unknowable: drop the partial blink
    // rather than misreading it as a long blink (which would pause the app).
    if (rawDt > 150) this.blinkActive = false;
    if (present && quality.level !== 'poor') this.classifyBlink(frame, events);
    else {
      this.blinkActive = false;
      this.pendingSingleAt = null;
    }

    // Smile latch.
    this.classifySmile(frame, t, present && quality.level !== 'poor', events);

    // Presence pause/resume.
    this.classifyPresence(frame, t, present, events);

    if (!this.breakSuggested && t >= this.opts.breakAfterMs) {
      this.breakSuggested = true;
      events.push({ type: 'break', t });
    }

    return {
      t,
      breathLevel: level,
      breathPhase: phase,
      scrollVelocity: this.paused ? 0 : this.velocity,
      paused: this.paused,
      events,
      quality,
      facePresent: present,
      diagnostics: {
        slope,
        targetVelocity: this.targetVelocity,
        deepInhaleMs: this.deepInhaleMs,
        blinkActive: this.blinkActive,
        lastBlinkMs: this.lastBlinkMs,
        smileFrames: this.smileFrames,
        gate: this.lastGate,
      },
    };
  }

  /** True when the page is barely moving, so an undo is likely deliberate. */
  private settled(): boolean {
    return Math.abs(this.velocity) < 0.12;
  }

  private slope(): number {    const pts = this.breath;
    if (pts.length < 3) return 0;
    const first = pts[0]!;
    const span = (pts[pts.length - 1]!.t - first.t) / 1000;
    if (span < 0.12) return 0;
    // Least-squares slope over the window.
    const n = pts.length;
    let sx = 0, sy = 0, sxx = 0, sxy = 0;
    for (const p of pts) {
      const x = (p.t - first.t) / 1000;
      sx += x; sy += p.level; sxx += x * x; sxy += x * p.level;
    }
    const denom = n * sxx - sx * sx;
    if (Math.abs(denom) < 1e-9) return 0;
    return (n * sxy - sx * sy) / denom;
  }

  private classifyBlink(frame: SignalFrame, events: TideEvent[]): void {
    const t = frame.t;
    if (frame.face.blink && !this.blinkActive) {
      this.blinkActive = true;
      this.blinkStart = t;
    } else if (!frame.face.blink && this.blinkActive) {
      this.blinkActive = false;
      const dur = t - this.blinkStart;
      if (dur >= this.blinkProfile.minBlinkMs && dur <= this.blinkProfile.maxBlinkMs) {
        this.lastBlinkMs = dur;
        if (dur >= this.blinkProfile.longBlinkMs) {
          this.pendingSingleAt = null;
          events.push({ type: 'blink', kind: 'long', t });
        } else if (this.settled() && this.pendingSingleAt !== null && t - this.pendingSingleAt <= this.blinkProfile.doubleGapMs) {
          this.pendingSingleAt = null;
          events.push({ type: 'blink', kind: 'double', t });
        } else {
          this.pendingSingleAt = t;
        }
      }
    }
    // Never confirm a single while the eyes are closed: that closure may still
    // turn out to be the second blink of a double, or a long blink.
    if (!this.blinkActive && this.pendingSingleAt !== null && t - this.pendingSingleAt >= this.opts.singleBlinkDelayMs) {
      this.pendingSingleAt = null;
      events.push({ type: 'blink', kind: 'single', t });
    }
  }

  private classifySmile(frame: SignalFrame, t: number, usable: boolean, events: TideEvent[]): void {
    const expr = (frame.face.expression ?? '').toLowerCase();
    // A smile is part of speech and should not undo a page mid-sentence, and a
    // paused or moving session ignores face-driven undo (keyboard still works).
    const isSmile =
      usable && this.settled() && !frame.face.talking && !this.paused && /smil|happy|joy|grin/.test(expr);
    if (isSmile) {
      this.neutralFrames = 0;
      this.smileFrames++;
      if (!this.smileLatched && this.smileFrames >= 4 && t - this.lastSmileAt >= this.opts.smileRefractoryMs) {
        this.smileLatched = true;
        this.lastSmileAt = t;
        events.push({ type: 'smile', t });
      }
    } else {
      this.smileFrames = 0;
      if (this.smileLatched) {
        this.neutralFrames++;
        if (this.neutralFrames >= 8) this.smileLatched = false;
      }
    }
  }

  private classifyPresence(frame: SignalFrame, t: number, present: boolean, events: TideEvent[]): void {
    if (!present) {
      this.presentSince = null;
      if (this.awaySince === null) this.awaySince = t;
      if (!this.pausedByAway && t - this.awaySince >= this.opts.pauseAfterAwayMs) {
        this.pausedByAway = true;
        events.push({ type: 'pause', reason: 'lookAway', t });
      }
    } else {
      this.awaySince = null;
      if (this.pausedByAway) {
        if (this.presentSince === null) this.presentSince = t;
        if (t - this.presentSince >= this.opts.resumeAfterPresentMs) {
          this.pausedByAway = false;
          this.presentSince = null;
          events.push({ type: 'resume', t });
        }
      }
    }
  }
}
