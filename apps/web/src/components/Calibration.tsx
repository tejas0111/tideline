import { useEffect, useRef, useState } from 'react';
import type { SignalFrame } from '@tideline/protocol';
import {
  defaultCalibration,
  TideEngine,
  type BreathPhase,
  type Calibration as CalibrationModel,
  type EngineOutput,
} from '@tideline/signal-engine';
import { useSignalStream, type SourceMode } from '../lib/useSignalStream';
import { useDwellTargets } from '../lib/useDwellTargets';
import { STEP_LIMITS, stepReady, type CalStepId } from '../lib/calibration';
import { CameraPreview } from './CameraPreview';

const STEPS: ReadonlyArray<{ id: CalStepId; title: string; copy: string }> = [
  { id: 'settle', title: 'Settle in', copy: 'Look toward the camera and sit back so your chest is in view. This step ticks after a moment.' },
  { id: 'inhale', title: 'Breathe all the way in', copy: 'Breathe in slowly and follow the bar up. The step ticks the moment your breath turns around to leave.' },
  { id: 'exhale', title: 'Now let it all the way out', copy: 'Let it out slowly and completely. The step ticks when the out-breath ends.' },
  { id: 'blink', title: 'Blink twice', copy: 'Blink twice, slowly and deliberately. The counter goes up with each blink.' },
];

const DEMO_COPY: Record<CalStepId, string> = {
  settle: 'Demo signals are already flowing. Sit back - nothing is expected of you.',
  inhale: 'The demo breath is rising. With a camera, this is where you would fill your chest.',
  exhale: 'And falling. With your camera, this maps your own exhale.',
  blink: 'Demo blinks are being detected. With your camera, blink twice, slowly.',
};

interface Props {
  mode: SourceMode;
  onDone: (calibration: CalibrationModel) => void;
  onSkip: () => void;
  onUseDemo: () => void;
  onBack: () => void;
}

export function Calibration({ mode, onDone, onSkip, onUseDemo, onBack }: Props) {
  const [stepIndex, setStepIndex] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [done, setDone] = useState(false);
  const [level, setLevel] = useState(0.5);
  const [blinks, setBlinks] = useState(0);
  const [phase, setPhase] = useState<BreathPhase>('hold');
  const [waiting, setWaiting] = useState(false);
  const [summary, setSummary] = useState<CalibrationModel | null>(null);
  const [blinkMs, setBlinkMs] = useState<number | null>(null);
  const latest = useRef<SignalFrame | null>(null);
  const lastOut = useRef<EngineOutput | null>(null);
  const engine = useRef<TideEngine | null>(null);
  if (engine.current === null) {
    const e = new TideEngine({});
    e.setCalibration({ ...defaultCalibration });
    engine.current = e;
  }
  const mountAt = useRef(performance.now());
  const stepStart = useRef(performance.now());
  const stepIndexRef = useRef(0);
  const range = useRef({ min: Infinity, max: -Infinity });
  const blinksRef = useRef(0);
  const blinkDurations = useRef<number[]>([]);
  const blinkStart = useRef<number | null>(null);
  const prevBlink = useRef(false);
  const sawExhale = useRef(false);
  const framesSeen = useRef(0);
  const mainRef = useRef<HTMLElement | null>(null);
  // The same dwell grammar as the reader: a steady breath fills the ring on
  // the nearest control and a blink chooses it, so setup finishes hands-free.
  useDwellTargets(mainRef, latest, { onCommit: (el) => el.click() });

  const stream = useSignalStream(
    mode,
    (f) => {
      latest.current = f;
      framesSeen.current += 1;
      // The same engine as the reader: its breath phases and blink edges are
      // what the steps follow, so calibration measures the real signal.
      const out = engine.current!.push(f);
      lastOut.current = out;
      const raw = f.breath.chest;
      if (raw != null) {
        range.current.min = Math.min(range.current.min, raw);
        range.current.max = Math.max(range.current.max, raw);
      }
      if (STEPS[stepIndexRef.current]?.id === 'blink') {
        const was = prevBlink.current;
        if (f.face.blink && !was) {
          blinksRef.current += 1;
          blinkStart.current = f.t;
          setBlinks(blinksRef.current);
        }
        if (!f.face.blink && was && blinkStart.current !== null) {
          blinkDurations.current.push(f.t - blinkStart.current);
          blinkStart.current = null;
        }
        prevBlink.current = f.face.blink;
      } else {
        prevBlink.current = f.face.blink;
      }
    },
    { camera: mode === 'live' },
  );

  useEffect(() => {
    if (done) return;
    const id = window.setInterval(() => {
      const step = STEPS[stepIndexRef.current]!;
      const now = performance.now();
      const dt = now - stepStart.current;
      setElapsed(dt);
      const out = lastOut.current;
      if (out) {
        setLevel(out.breathLevel);
        setPhase((prev) => (prev === out.breathPhase ? prev : out.breathPhase));
      }
      // A live session with no frames at all is not a calibration: say so and
      // hold still instead of advancing on a timer.
      if (mode === 'live' && framesSeen.current === 0) {
        setWaiting(now - mountAt.current > 2500);
        return;
      }
      setWaiting(false);
      if (step.id === 'exhale' && out?.breathPhase === 'exhale') sawExhale.current = true;
      const ready = stepReady(step.id, {
        elapsedMs: dt,
        phase: out?.breathPhase ?? ('hold' as BreathPhase),
        sawExhale: sawExhale.current,
        blinks: blinksRef.current,
        framesSeen: framesSeen.current,
        mode,
      });
      if (!ready) return;
      if (stepIndexRef.current < STEPS.length - 1) {
        const next = stepIndexRef.current + 1;
        stepIndexRef.current = next;
        setStepIndex(next);
        stepStart.current = now;
        setElapsed(0);
        sawExhale.current = false;
        if (STEPS[next]!.id === 'blink') {
          blinksRef.current = 0;
          blinkDurations.current = [];
          blinkStart.current = null;
          prevBlink.current = false;
          setBlinks(0);
        }
      } else {
        const { min, max } = range.current;
        const hasRange = Number.isFinite(min) && Number.isFinite(max) && max - min > 1e-6;
        const durs = blinkDurations.current;
        const measuredBlink = durs.length ? durs.reduce((a, b) => a + b, 0) / durs.length : null;
        const model: CalibrationModel = {
          breathFloor: Number.isFinite(min) ? min : 0,
          breathCeil: Number.isFinite(max) ? max : 1,
          neutral: Number.isFinite(min) && Number.isFinite(max) ? (min + max) / 2 : 0.5,
          blinkMs: measuredBlink ?? 250,
          completedAt: hasRange ? Date.now() : null,
        };
        setBlinkMs(measuredBlink);
        setSummary(model);
        setDone(true);
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [done, mode]);

  const step = STEPS[stepIndex]!;
  const progress = (stepIndex + Math.min(1, elapsed / STEP_LIMITS[step.id])) / STEPS.length;
  // Label the signal, not just the hardware: a camera can be on while the
  // bridge is still serving its demo replay.
  const signalLabel =
    mode === 'demo'
      ? 'demo signals'
      : stream.live
        ? 'camera'
        : stream.camera.state === 'active'
          ? 'camera on · demo signal from bridge'
          : 'no camera signal';
  const noSignalMessage =
    stream.message ?? stream.camera.message ?? 'No camera signal yet. The bridge or camera did not deliver frames.';

  return (
    <div className="flow-shell">
      <header className="flow-nav">
        <button type="button" className="link-button" onClick={onBack} aria-label="Back">
          ← Back
        </button>
        <span className="mono-label">Calibration · {signalLabel}</span>
      </header>
      <main className="calibration" ref={mainRef}>
        <CameraPreview stream={stream.preview} />
        {done ? (
          <>
            <p className="eyebrow">That is enough</p>
            <h1 className="display">Your tide is set.</h1>
            <p className="lede">These are your ranges. You can recalibrate at any time.</p>
            <dl className="calibration-summary">
              <div>
                <dt>Breath range</dt>
                <dd>
                  {summary?.completedAt
                    ? `${Math.round((summary.breathCeil - summary.breathFloor) * 100) / 100} units`
                    : 'auto-ranging'}
                </dd>
              </div>
              <div>
                <dt>Blink</dt>
                <dd>{blinkMs !== null ? `${Math.round(blinkMs)} ms` : 'default'}</dd>
              </div>
              <div>
                <dt>Source</dt>
                <dd>{signalLabel}</dd>
              </div>
            </dl>
            <div className="button-row">
              <button type="button" className="btn primary tide-target" data-tide-target onClick={() => summary && onDone(summary)}>
                Start reading
              </button>
              <button type="button" className="btn ghost tide-target" data-tide-target onClick={() => window.location.reload()}>
                Recalibrate
              </button>
            </div>
          </>
        ) : waiting ? (
          <>
            <p className="eyebrow">No signal yet</p>
            <h1 className="display">No camera signal.</h1>
            <p className="lede" role="status">
              {noSignalMessage}
            </p>
            <p className="lede">
              Calibration measures your breath and blinks, so it can&apos;t run without a signal. Demo signals work
              right here, or you can skip and use defaults.
            </p>
            <div className="button-row">
              <button type="button" className="btn primary tide-target" data-tide-target onClick={onUseDemo}>
                Continue with demo signals
              </button>
              <button type="button" className="btn ghost tide-target" data-tide-target onClick={onSkip}>
                Skip calibration - use defaults
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="eyebrow">Find your tide</p>
            <h1 className="display">{step.title}</h1>
            <p className="lede">{mode === 'demo' ? DEMO_COPY[step.id] : step.copy}</p>
            {mode === 'live' && stream.camera.message ? (
              <div className="camera-row">
                <p className={`camera-note camera-${stream.camera.state}`} role="status">{stream.camera.message}</p>
                {stream.camera.state !== 'active' && stream.camera.state !== 'requesting' ? (
                  <button type="button" className="btn tiny tide-target" data-tide-target onClick={onUseDemo}>
                    Continue with demo signals
                  </button>
                ) : null}
              </div>
            ) : null}
            <ol className="calibration-steps" aria-label="Calibration steps">
              {STEPS.map((s, i) => (
                <li key={s.id} className={i < stepIndex ? 'done' : i === stepIndex ? 'current' : undefined}>
                  {i < stepIndex ? '✓ ' : ''}
                  {s.title}
                </li>
              ))}
            </ol>
            <div className="calibration-stage" aria-live="polite">
              <div className="breath-gauge" aria-hidden="true">
                <span style={{ height: `${Math.round(level * 100)}%` }} />
                <i className="gauge-mid" />
              </div>
              <div className="calibration-readout">
                <span className="mono-label">
                  {step.id === 'blink'
                    ? `blinks captured · ${blinks}/2`
                    : `breath · ${Math.round(level * 100)}% · ${phase === 'inhale' ? 'breathing in' : phase === 'exhale' ? 'breathing out' : 'steady'}`}
                </span>
                <span className="mono-label step-count">
                  {stepIndex + 1} / {STEPS.length}
                </span>
              </div>
            </div>
            <div className="progress-track" role="progressbar" aria-label="Calibration progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
              <span style={{ width: `${progress * 100}%` }} />
            </div>
            <button type="button" className="link-button subtle tide-target" data-tide-target onClick={onSkip}>
              Skip calibration - use defaults
            </button>
          </>
        )}
      </main>
    </div>
  );
}
