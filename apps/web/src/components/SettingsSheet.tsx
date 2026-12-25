import type { ReaderSettings } from '../lib/reading';
import { useModal } from '../lib/useModal';

interface Props {
  settings: ReaderSettings;
  onChange: (next: ReaderSettings) => void;
  onClose: () => void;
}

export function SettingsSheet({ settings, onChange, onClose }: Props) {
  const ref = useModal<HTMLElement>(onClose);
  return (
    <div className="sheet-backdrop" onClick={onClose} role="presentation">
      <section
        ref={ref}
        tabIndex={-1}
        className="settings-sheet"
        data-sheet
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
        onClick={(e) => e.stopPropagation()}
      >
        <header>
          <h2 id="settings-title">Reading settings</h2>
          <button type="button" className="icon-button tide-target" data-tide-target onClick={onClose} aria-label="Close settings">
            Close
          </button>
        </header>

        <fieldset>
          <legend>Text size</legend>
          <div className="segmented">
            {[0.9, 1, 1.25, 1.5].map((scale) => (
              <button
                key={scale}
                type="button"
                className="tide-target"
                data-tide-target
                aria-pressed={settings.textScale === scale}
                onClick={() => onChange({ ...settings, textScale: scale })}
              >
                {scale === 0.9 ? 'A-' : scale === 1 ? 'A' : scale === 1.25 ? 'A+' : 'A++'}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend>Scroll</legend>
          <div className="segmented">
            <button
              type="button"
              className="tide-target"
              data-tide-target
              aria-pressed={settings.scrollMode === 'continuous'}
              onClick={() => onChange({ ...settings, scrollMode: 'continuous' })}
            >
              Continuous
            </button>
            <button
              type="button"
              className="tide-target"
              data-tide-target
              aria-pressed={settings.scrollMode === 'step'}
              onClick={() => onChange({ ...settings, scrollMode: 'step' })}
            >
              Step
            </button>
          </div>
          <p className="fine">Step moves a few lines on each completed exhale - less tiring.</p>
        </fieldset>

        <label className="field">
          <span>Ring dwell · {settings.dwellMs} ms (how long the ring must be held before a blink counts)</span>
          <input
            type="range"
            className="tide-target"
            data-tide-target
            min={600}
            max={1600}
            step={100}
            value={settings.dwellMs}
            onChange={(e) => onChange({ ...settings, dwellMs: Number(e.target.value) })}
          />
        </label>

        <label className="field">
          <span>Breath sensitivity · {settings.sensitivity.toFixed(1)}</span>
          <input
            type="range"
            className="tide-target"
            data-tide-target
            min={0.5}
            max={2}
            step={0.1}
            value={settings.sensitivity}
            onChange={(e) => onChange({ ...settings, sensitivity: Number(e.target.value) })}
          />
        </label>

        <label className="check">
          <input
            type="checkbox"
            className="tide-target"
            data-tide-target
            checked={settings.invert}
            onChange={(e) => onChange({ ...settings, invert: e.target.checked })}
          />
          <span>Invert direction (inhale scrolls forward)</span>
        </label>

        <label className="check">
          <input
            type="checkbox"
            className="tide-target"
            data-tide-target
            checked={settings.reduceMotion}
            onChange={(e) => onChange({ ...settings, reduceMotion: e.target.checked })}
          />
          <span>Reduce motion</span>
        </label>

        <label className="check">
          <input
            type="checkbox"
            className="tide-target"
            data-tide-target
            checked={settings.undoGestures}
            onChange={(e) => onChange({ ...settings, undoGestures: e.target.checked })}
          />
          <span>Undo gestures (smile, double blink). Off by default, since ordinary expressions can fire them - turn on if you want them.</span>
        </label>

        <label className="check">
          <input
            type="checkbox"
            className="tide-target"
            data-tide-target
            checked={settings.dwellOnly}
            onChange={(e) => onChange({ ...settings, dwellOnly: e.target.checked })}
          />
          <span>Dwell-only commit: hold the armed ring to open, no blink needed</span>
        </label>

        <label className="check">
          <input
            type="checkbox"
            className="tide-target"
            data-tide-target
            checked={settings.highContrast}
            onChange={(e) => onChange({ ...settings, highContrast: e.target.checked })}
          />
          <span>High contrast (black on white, heavier outlines)</span>
        </label>

        <p className="fine">
          Settings are the only thing Tideline keeps. They stay in this browser's local storage - no account, no
          server.
        </p>
      </section>
    </div>
  );
}
