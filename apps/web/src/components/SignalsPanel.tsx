import type { HudState } from './Hud';
import { useModal } from '../lib/useModal';

function Meter({ value }: { value: number }) {
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <span className="meter" aria-hidden="true">
      <span style={{ width: `${pct}%` }} />
    </span>
  );
}

/** Shows the exact decision chain behind the current frame. Nothing here is decorative. */
export function SignalsPanel({ hud, onClose }: { hud: HudState; onClose: () => void }) {
  const d = hud.diagnostics;
  const ref = useModal<HTMLElement>(onClose);
  return (
    <div className="sheet-backdrop" onClick={onClose} role="presentation">
      <section
        ref={ref}
        tabIndex={-1}
        className="settings-sheet signals-sheet"
        data-sheet
        role="dialog"
        aria-modal="true"
        aria-labelledby="signals-title"
        onClick={(e) => e.stopPropagation()}
      >
        <header>
          <h2 id="signals-title">Signal detail</h2>
          <button type="button" className="icon-button tide-target" data-tide-target onClick={onClose} aria-label="Close signal detail">
            Close
          </button>
        </header>
        <p className="fine">
          The values behind every decision. Actions are gated on presence and quality; pulse and HRV are shown for
          context and never gate anything.
        </p>
        <dl className="signal-rows">
          <div>
            <dt>Source</dt>
            <dd>{hud.source === 'live' ? 'live camera' : hud.source === 'recorded' ? 'recorded SmartSpectra session' : 'demo signals'}</dd>
          </div>
          <div>
            <dt>Render</dt>
            <dd>{hud.fps} fps</dd>
          </div>
          <div>
            <dt>Breath level</dt>
            <dd>
              <Meter value={hud.level} /> {hud.level.toFixed(2)}
            </dd>
          </div>
          <div>
            <dt>Phase</dt>
            <dd>{hud.phase}</dd>
          </div>
          <div>
            <dt>Slope</dt>
            <dd>{d.slope.toFixed(3)} /s</dd>
          </div>
          <div>
            <dt>Scroll target</dt>
            <dd>
              <Meter value={(d.targetVelocity + 1) / 2} /> {d.targetVelocity.toFixed(2)}
            </dd>
          </div>
          <div>
            <dt>Blink</dt>
            <dd>
              {d.blinkActive ? 'closed' : 'open'}
              {d.lastBlinkMs !== null ? ` · last ${Math.round(d.lastBlinkMs)} ms` : ''}
            </dd>
          </div>
          <div>
            <dt>Smile hold</dt>
            <dd>{d.smileFrames} frames</dd>
          </div>
          <div>
            <dt>Quality</dt>
            <dd>
              {hud.quality.level}
              {hud.quality.hint ? ` · ${hud.quality.hint}` : ''}
            </dd>
          </div>
          <div>
            <dt>Gate</dt>
            <dd className={d.gate === 'ok' ? 'gate-ok' : 'gate-blocked'}>{d.gate}</dd>
          </div>
          <div>
            <dt>Focus armed</dt>
            <dd className={hud.armed ? 'gate-ok' : 'gate-blocked'}>{hud.armed ? 'yes - blink commits' : 'settling'}</dd>
          </div>
        </dl>
        <button
          type="button"
          className="btn ghost"
          onClick={() => {
            void navigator.clipboard?.writeText(JSON.stringify(hud, null, 2));
          }}
        >
          Copy diagnostics
        </button>
        <p className="fine">No signal data leaves this page; copying is your choice.</p>
      </section>
    </div>
  );
}
