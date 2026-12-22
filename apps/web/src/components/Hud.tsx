import type { QualitySample } from '@tideline/protocol';
import type { EngineDiagnostics } from '@tideline/signal-engine';
import { BreathRibbon } from './BreathRibbon';
import { formatClock } from '../lib/reading';

export interface HudState {
  level: number;
  phase: 'inhale' | 'exhale' | 'hold';
  history: number[];
  paused: boolean;
  present: boolean;
  quality: QualitySample;
  pulse: number | null;
  breathRate: number | null;
  elapsedMs: number;
  progress: number;
  source: 'demo' | 'live';
  diagnostics: EngineDiagnostics;
  fps: number;
  /** Dwell fill 0..1 - a blink only commits at 1. */
  dwell: number;
  /** True once the ring has been held steady long enough for a blink to commit. */
  armed: boolean;
}

interface Props {
  hud: HudState;
  onPause: () => void;
  onEnd: () => void;
  onSettings: () => void;
}

export function Hud({ hud, onPause, onEnd, onSettings }: Props) {
  const qualityTone = hud.quality.level === 'good' ? 'ok' : hud.quality.level === 'fair' ? 'warn' : hud.quality.level === 'poor' ? 'bad' : 'idle';
  return (
    <footer className="hud" aria-label="Reading controls and live signals">
      <div className="hud-progress" aria-hidden="true">
        <span style={{ width: `${Math.round(hud.progress * 100)}%` }} />
      </div>
      <div className="hud-ribbon">
        <BreathRibbon history={hud.history} phase={hud.phase} paused={hud.paused} compact />
      </div>
      <dl className="hud-stats">
        <div>
          <dt>Breath</dt>
          <dd>{hud.breathRate ? `${Math.round(hud.breathRate)}/min` : '--'}</dd>
        </div>
        <div>
          <dt>Pulse</dt>
          <dd>{hud.pulse ? `${Math.round(hud.pulse)} bpm` : '--'}</dd>
        </div>
        <div>
          <dt>Signal</dt>
          <dd className={`quality quality-${qualityTone}`}>
            <span className="dot" aria-hidden="true" />
            {hud.quality.level === 'unknown' ? 'waiting' : hud.quality.level}
          </dd>
        </div>
        <div>
          <dt>Session</dt>
          <dd>{formatClock(hud.elapsedMs)}</dd>
        </div>
      </dl>
      <div className="hud-actions">
        <span className={`source-chip ${hud.source}`}>{hud.source === 'live' ? 'live camera' : 'demo signals'}</span>
        <span className={`ring-state ${hud.armed ? 'is-armed' : ''}`} aria-live="polite">
          <i aria-hidden="true" />
          {hud.armed ? 'ring armed' : hud.dwell > 0 ? `ring ${Math.round(hud.dwell * 100)}%` : 'ring idle'}
        </span>
        <button type="button" className="icon-button" onClick={onPause} aria-label={hud.paused ? 'Resume reading' : 'Pause reading'}>
          {hud.paused ? 'Resume' : 'Pause'}
        </button>
        <button type="button" className="icon-button" onClick={onSettings} aria-label="Reading settings">
          Settings
        </button>
        <button type="button" className="icon-button quiet" onClick={onEnd} aria-label="End session">
          End
        </button>
      </div>
    </footer>
  );
}
