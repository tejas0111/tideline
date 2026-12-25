import { ReaderPreview } from './ReaderPreview';
import { SiteFooter, SiteNav } from './SiteChrome';

const SIGNALS = [
  ['Breathing waveform', 'Moves the page - speed follows your exhale'],
  ['Blink', 'Opens the ringed target'],
  ['Smile', 'Goes back'],
  ['Presence', 'Look away and everything waits'],
  ['Pulse / HRV', 'Shown for context, never decides'],
];

export function Landing() {
  return (
    <div className="site">
      <SiteNav />

      <main>
        <section className="hero">
          <div className="hero-copy">
            <p className="eyebrow">Hands-free reading · camera only</p>
            <h1 className="display">Read with your breath.</h1>
            <p className="lede">
              Tideline turns a laptop camera into a reading desk you can drive without your hands. Breathe out and
              the page moves. Blink and the link opens. Look away and it waits.
            </p>
            <div className="button-row">
              <a className="btn primary" href="#/read">
                Try the reader
              </a>
              <a className="btn ghost" href="#demo-video">
                Watch the demo
              </a>
            </div>
            <p className="fine">Nothing leaves your laptop. No account, no wearables, no stored video.</p>
          </div>
          <div className="hero-visual">
            <ReaderPreview />
            <p className="preview-caption mono-label">Live preview · synthetic demo signals</p>
          </div>
        </section>

        <section className="signal-strip" aria-label="Signals Tideline uses">
          <span className="mono-label">breath</span><i />
          <span className="mono-label">blink</span><i />
          <span className="mono-label">smile</span><i />
          <span className="mono-label">presence</span><i />
          <span className="mono-label">pulse</span>
        </section>

        <section className="editorial">
          <p className="eyebrow">Why this exists</p>
          <div className="editorial-grid">
            <h2 className="display">Hands-free shouldn't mean hardware-first.</h2>
            <div className="editorial-copy">
              <p>
                Switch access is binary: scan, wait, press. Eye tracking is precise but needs dedicated hardware and
                leaves you holding a gaze. Voice is powerful, and public. Sip-and-puff works, with a tube in your mouth.
              </p>
              <p>
                The laptop already has a camera. You already know how to breathe. Tideline puts those two facts
                together: a continuous channel for movement, a blink for commitment, an expression for undo.
              </p>
              <p className="pull-quote">The page should keep pace with you, not the other way around.</p>
            </div>
          </div>
        </section>

        <section className="steps-section">
          <p className="eyebrow">How it works</p>
          <ol className="steps">
            <li>
              <span className="step-number">01</span>
              <div>
                <h3>Consent</h3>
                <p>The camera stays off until you say yes. Prefer not to be seen? Demo signals drive the same reader.</p>
              </div>
            </li>
            <li>
              <span className="step-number">02</span>
              <div>
                <h3>Calibrate</h3>
                <p>Four breaths, two blinks. Tideline maps your range in under twenty seconds - or auto-ranges.</p>
              </div>
            </li>
            <li>
              <span className="step-number">03</span>
              <div>
                <h3>Read</h3>
                <p>Breath moves. Blink commits. Smile undoes. Look away and it waits for you.</p>
              </div>
            </li>
          </ol>
        </section>

        <section className="signals-section">
          <p className="eyebrow">What it listens to</p>
          <h2 className="display">Five signals. One of them moves the page.</h2>
          <ul className="signal-list">
            {SIGNALS.map(([name, role]) => (
              <li key={name}>
                <span>{name}</span>
                <span className="signal-role">{role}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="privacy-band">
          <div>
            <p className="eyebrow">Privacy is architecture</p>
            <h2 className="display">The camera never leaves your laptop.</h2>
          </div>
          <ul>
            <li>No video, frames or vitals are stored - ever.</li>
            <li>SDK telemetry is off in code, not just in a policy.</li>
            <li>Only display settings persist, in this browser.</li>
          </ul>
          <a className="btn light" href="#/privacy">How data is handled</a>
        </section>

        <section className="video-section" id="demo-video">
          <div className="video-copy">
            <p className="eyebrow">The demo</p>
            <h2 className="display">Seventy-five seconds, no hands.</h2>
            <p>
              A short walk through a real session: consent, calibration, breath scrolling, a blink that opens a link,
              a smile that comes back. Demo signals are labeled on screen.
            </p>
          </div>
          <figure className="video-frame">
            <video controls preload="metadata" poster={`${import.meta.env.BASE_URL}demo/poster.webp`} width="1280" height="720">
              <source src={`${import.meta.env.BASE_URL}demo/tideline-demo.mp4`} type="video/mp4" />
              Your browser can't play this video. <a href={`${import.meta.env.BASE_URL}demo/tideline-demo.mp4`}>Download it</a>.
            </video>
            <figcaption className="mono-label">Tideline · demo cut · 16:9</figcaption>
          </figure>
        </section>

        <section className="closing">
          <p className="eyebrow">Ready when you are</p>
          <h2 className="display">Sit back. Breathe. Read.</h2>
          <div className="button-row">
            <a className="btn primary" href="#/read">Open the reader</a>
            <a className="btn ghost" href="#/docs/getting-started">Read the docs</a>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
