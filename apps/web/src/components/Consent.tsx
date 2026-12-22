import { useState } from 'react';
import { Wordmark } from './Wordmark';
import type { SourceMode } from '../lib/useSignalStream';

interface Props {
  onChoose: (mode: SourceMode) => void;
  onBack: () => void;
}

export function Consent({ onChoose, onBack }: Props) {
  const [agreed, setAgreed] = useState(false);
  const canUseCamera = ['localhost', '127.0.0.1', '::1', '[::1]'].includes(window.location.hostname);
  return (
    <div className="flow-shell">
      <header className="flow-nav">
        <button type="button" className="link-button" onClick={onBack} aria-label="Tideline - back to the site">
          <Wordmark small />
        </button>
        <span className="mono-label">New session</span>
      </header>
      <main className="consent">
        <p className="eyebrow">Consent, first</p>
        <h1 className="display">Before we look at you.</h1>
        <p className="lede">
          Tideline reads your breath, blinks and expressions from the camera. Everything happens on this device.
        </p>

        <div className="consent-grid">
          <ul className="fact-list">
            <li>
              <strong>The camera starts only when you say so.</strong> Nothing is captured before you choose, and you can
              pause or end the session at any moment.
            </li>
            <li>
              <strong>Nothing is stored or sent.</strong> No video, frames, landmarks or vitals are written anywhere.
              Only your display settings stay in this browser.
            </li>
            <li>
              <strong>SDK telemetry is off.</strong> The SmartSpectra SDK is configured with <code>enableTelemetry: false</code>.
            </li>
            <li>
              <strong>No diagnosis, ever.</strong> Tideline is a reading aid, not a medical device. Pulse and breath
              numbers are for orientation only.
            </li>
          </ul>
          <aside className="consent-card" aria-label="This session">
            <h2>This session</h2>
            <dl>
              <div><dt>Camera</dt><dd>Off until you choose</dd></div>
              <div><dt>Processing</dt><dd>On this device</dd></div>
              <div><dt>Storage</dt><dd>None</dd></div>
              <div><dt>Telemetry</dt><dd>Off</dd></div>
              <div><dt>Keeps</dt><dd>Nothing after you end</dd></div>
            </dl>
          </aside>
        </div>

        <div className="consent-actions">
          {canUseCamera ? (
            <>
              <label className="check">
                <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
                <span>I understand the camera is used for this session only.</span>
              </label>
              <div className="button-row">
                <button type="button" className="btn primary" disabled={!agreed} onClick={() => onChoose('live')}>
                  Use my camera
                </button>
                <button type="button" className="btn ghost" onClick={() => onChoose('demo')}>
                  Try with demo signals
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="fine hosted-note">
                The hosted demo runs on demo signals. Camera mode runs on your machine, where the signal bridge can
                reach the camera - start it with <code>pnpm dev</code> (see the docs).
              </p>
              <div className="button-row">
                <button type="button" className="btn primary" onClick={() => onChoose('demo')}>
                  Try with demo signals
                </button>
                <a className="btn ghost" href="#/docs/getting-started">
                  Run it locally
                </a>
              </div>
            </>
          )}
        </div>
        <p className="fine">
          Tideline is a reading aid, not a medical device. It does not diagnose or treat anything. Setup and consent
          take a moment, and can be done with a helper - the reading session itself is hands-free.{' '}
          <a href="#/privacy">How data is handled</a>
        </p>
      </main>
    </div>
  );
}
