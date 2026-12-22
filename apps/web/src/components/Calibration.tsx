import { useEffect, useRef, useState } from 'react';
import type { SignalFrame } from '@tideline/protocol';
import type { Calibration as CalibrationModel } from '@tideline/signal-engine';
import { useSignalStream, type SourceMode } from '../lib/useSignalStream';
import { useDwellTargets } from '../lib/useDwellTargets';
import { CameraPreview } from './CameraPreview';

const STEPS = [
  { id: 'settle', ms: 2200, title: 'Settle in', copy: 'Look toward the camera. Blink normally.' },
  { id: 'inhale', ms: 3600, title: 'Breathe all the way in', copy: 'Fill your chest, then hold it at the top.' },
  { id: 'exhale', ms: 4600, title: 'Now let it all the way out', copy: 'Slow and complete, like fogging a window.' },
  { id: 'blink', ms: 6000, title: 'Blink twice', copy: 'Slow, deliberate blinks - not a squint.' },
] as const;

const DEMO_COPY: Record<string, string> = {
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
  const latest = useRef<SignalFrame | null>(null);
  const stepStart = useRef(performance.now());
  const range = useRef({ min: Infinity, max: -Infinity });
  const collect = useRef({ min: Infinity, max: -Infinity, blinks: [] as number[], blinkStart: null as number | null });
  const framesSeen = useRef(0);
  const [summary, setSummary] = useState<CalibrationModel | null>(null);
  const mainRef = useRef<HTMLElement | null>(null);
  // The same dwell grammar as the reader: a steady breath fills the ring on
  // the nearest control and a blink chooses it, so setup finishes hands-free.
  useDwellTargets(mainRef, latest, { onCommit: (el) => el.click() });

  const stream = useSignalStream(mode, (f) => {
    latest.current = f;
    framesSeen.current += 1;
    const raw = f.breath.chest;
    if (raw != null) {
      range.current.min = Math.min(range.current.min, raw);
      range.current.max = Math.max(range.current.max, raw);
      const step = STEPS[stepIndex]?.id;
      if (step === 'inhale') collect.current.max = Math.max(collect.current.max, raw);
      else if (step === 'exhale') collect.current.min = Math.min(collect.current.min, raw);
    }
    if (f.face.blink && collect.current.blinkStart === null) collect.current.blinkStart = f.t;
    if (!f.face.blink && collect.current.blinkStart !== null) {
      collect.current.blinks.push(f.t - collect.current.blinkStart);
      collect.current.blinkStart = null;
    }
  }, { camera: mode === 'live' });

  useEffect(() => {
    if (done) return;
    const id = window.setInterval(() => {
      const step = STEPS[stepIndex]!;
      const dt = performance.now() - stepStart.current;
      setElapsed(dt);
      const raw = latest.current?.breath.chest;
      if (raw != null) {
        const span = range.current.max - range.current.min;
        setLevel(span > 1e-6 ? (raw - range.current.min) / span : 0.5);
      }
      const enough = step.id === 'blink' ? collect.current.blinks.length >= 2 : false;
      if (dt >= step.ms || enough) {
        if (stepIndex < STEPS.length - 1) {
          setStepIndex((i) => i + 1);
          stepStart.current = performance.now();
          setElapsed(0);
        } else {
          const c = collect.current;
          const hasRange = Number.isFinite(c.min) && Number.isFinite(c.max) && c.max - c.min > 50;
          const blinkMs = c.blinks.length ? c.blinks.reduce((a, b) => a + b, 0) / c.blinks.length : 250;
          const model: CalibrationModel = {
            breathFloor: Number.isFinite(c.min) ? c.min : 0,
            breathCeil: Number.isFinite(c.max) ? c.max : 1,
            neutral: Number.isFinite(c.min) && Number.isFinite(c.max) ? (c.min + c.max) / 2 : 0.5,
            blinkMs,
            completedAt: hasRange ? Date.now() : null,
          };
          setSummary(model);
          setDone(true);
        }
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [stepIndex, done]);

  const step = STEPS[stepIndex]!;
  const progress = (stepIndex + Math.min(1, elapsed / step.ms)) / STEPS.length;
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
        {!done ? (
          <>
            <p className="eyebrow">Find your tide</p>
            <h1 className="display">{step.title}</h1>
            <p className="lede">
              {mode === 'demo' ? DEMO_COPY[step.id] ?? step.copy : step.copy}
            </p>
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
            <div className="calibration-stage" aria-live="polite">
              <div className="breath-gauge" aria-hidden="true">
                <span style={{ height: `${Math.round(level * 100)}%` }} />
                <i className="gauge-mid" />
              </div>
              <div className="calibration-readout">
                <span className="mono-label">
                  {step.id === 'blink'
                    ? `blinks captured · ${collect.current.blinks.length}/2`
                    : `breath · ${Math.round(level * 100)}%`}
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
        ) : (
          <>
            <p className="eyebrow">{mode === 'live' && framesSeen.current === 0 ? 'No frames arrived' : 'That is enough'}</p>
            <h1 className="display">{mode === 'live' && framesSeen.current === 0 ? 'No signal measured.' : 'Your tide is set.'}</h1>
            <p className="lede">
              {mode === 'live' && framesSeen.current === 0
                ? 'The camera did not deliver frames, so there was nothing to measure. Tideline will auto-range while you read, or you can try again.'
                : 'These are your ranges. You can recalibrate at any time.'}
            </p>
            <dl className="calibration-summary">
              <div>
                <dt>Breath range</dt>
                <dd>{summary?.completedAt ? `${Math.round((summary.breathCeil - summary.breathFloor) * 10) / 10} units` : 'auto-ranging'}</dd>
              </div>
              <div>
                <dt>Blink</dt>
                <dd>{collect.current.blinks.length ? `${Math.round(summary?.blinkMs ?? 250)} ms` : 'default'}</dd>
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
        )}
      </main>
    </div>
  );
}
