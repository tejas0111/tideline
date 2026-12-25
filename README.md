<p align="center">
  <img src="docs/assets/landing.png" alt="Tideline landing page: Read with your breath." width="100%" />
</p>

<h1 align="center">Tideline</h1>

<p align="center"><strong>A hands-free reading desk. Your breath scrolls, a blink opens, looking away waits.</strong></p>

<p align="center">
  <a href="https://github.com/tejas0111/tideline/actions"><img alt="CI" src="https://github.com/tejas0111/tideline/actions/workflows/ci.yml/badge.svg" /></a>
  <img alt="MIT license" src="https://img.shields.io/badge/license-MIT-12525E" />
  <img alt="Node 20+" src="https://img.shields.io/badge/node-20%2B-191B1E" />
  <img alt="Presage SmartSpectra" src="https://img.shields.io/badge/signal-Presage%20SmartSpectra-B4472C" />
</p>

**Live site:** https://tejas0111.github.io/tideline · **Docs:** https://tejas0111.github.io/tideline/#/docs/getting-started · **Sandbox mirror:** https://4173-agrij76ilu7td2ow75y7y46w24.instabox.tech (temporary)

[![Watch the 75-second demo](docs/demo/poster.webp)](docs/demo/tideline-demo.mp4) · [Demo video (MP4, captioned)](docs/demo/tideline-demo.mp4)

**Judging this?** Start with [`docs/judging-guide.md`](docs/judging-guide.md) - one page mapping each official criterion to evidence in the repo.

---

## The problem

Millions of people can read but cannot reliably use a mouse or keyboard - hand tremors, RSI, spinal-cord injury, ALS, muscular dystrophy, post-stroke weakness. Today's hands-free options are expensive eye trackers, binary switch scanning, tube-based sip-and-puff hardware, or voice control that fails in shared spaces and with speech differences. Almost every laptop already has a camera, and almost everyone can breathe.

## What Tideline does

- **Breath moves the page.** The SmartSpectra breathing waveform drives a line-locked scroll: a deeper exhale advances faster, a pause stops dead, a held full inhale rewinds. Calibration maps *your* range instead of a default.
- **A blink commits.** The focus ring sits on the next link in reading order; one blink opens it. A long blink pauses. With undo gestures on, two quick blinks (or a smile) go back.
- **Looking away pauses.** Face presence gates every action. Poor light or no face means no motion and no clicks - Tideline stops instead of guessing.
- **Bring your own text.** Paste an article, drop in a `.txt`/`.md`, and read it hands-free.
- **Show your work.** A Signal detail panel exposes the decision chain (breath level, slope, scroll target, blink duration, gate reason, fps), so you can see exactly why an action happened - or didn't.

Pulse is shown for context only (HRV is decoded but not displayed in v1). It never decides anything - it is slower and noisier than breath, and pretending otherwise would be dishonest.

## 60-second quick start

```bash
git clone https://github.com/tejas0111/tideline.git
cd tideline
pnpm install
pnpm dev
```

Open http://localhost:5173, press **Open the reader**, and choose **Try with demo signals**. No camera, no API key, no network.

### Live camera mode

```bash
pnpm add @smartspectra/node-sdk --filter @tideline/bridge
export SMARTSPECTRA_API_KEY="your-key"   # https://physiology.presagetech.com
export TIDE_SOURCE=camera
pnpm dev
```

Then choose **Use my camera** on the consent screen. The bridge starts on port 8787.

### Record a real session, replay it forever

With a camera and a key, record one real session:

```bash
TIDE_RECORD=session.jsonl SMARTSPECTRA_API_KEY=... TIDE_SOURCE=camera pnpm --filter @tideline/bridge dev
```

Later, with no camera and no key:

```bash
TIDE_REPLAY=session.jsonl pnpm --filter @tideline/bridge dev
```

The replayed stream is your own recorded signals, still labeled as a replay in the UI. This is the honest way to make a real demo out of one capture. The recorder is a developer tool: it writes a local file you control, and it is off unless you set `TIDE_RECORD`.

### Keyboard fallback

Arrow keys simulate breath, <kbd>Space</kbd> is a blink, <kbd>B</kbd> back, <kbd>F</kbd> forward, <kbd>S</kbd> smile, <kbd>P</kbd> pause, <kbd>D</kbd> signal detail, <kbd>Esc</kbd> end.

## Architecture

```mermaid
flowchart LR
    Cam["Camera / video file / replay"] --> SDK["SmartSpectra SDK<br/>breathing · blink · expression · pulse"]
    SDK --> Bridge["apps/bridge<br/>Node WebSocket service"]
    Bridge -->|"SignalFrame JSON stream"| Web["apps/web<br/>React reader"]
    Web --> Engine["packages/signal-engine<br/>calibration · gestures · focus ladder"]
    Engine --> UI["Reader UI<br/>line-locked scroll · ring · actions"]
    UI --> Store["localStorage<br/>settings only"]
```

- `packages/signal-engine` - pure TypeScript state machine (breath normalization, blink classification, smile latch, presence gating, focus selection). No DOM, no camera, fully unit-tested.
- `apps/bridge` - the real SmartSpectra integration: requests breathing + cardio + face metrics, disables telemetry, maps protobuf metrics and validation status to one `SignalFrame` contract, and serves it over WebSocket. Camera frames can come from the SDK's own camera or from the browser, which asks for permission and streams RGBA frames into the SDK's custom-input API.
- `apps/web` - landing, consent, calibration, the reader, docs and privacy pages.

## How it uses SmartSpectra

| SDK capability | Tideline use |
| --- | --- |
| Chest/abdomen breathing trace | Continuous scroll velocity and direction |
| Breathing rate | HUD + calibration baseline |
| Blink detection | Select the focused target |
| Expression classification | Smile = back (undo gestures are opt-in) |
| Validation status (face presence) | Look-away pause, quality hints |
| Pulse rate | Shown in the HUD as context; HRV is decoded but not displayed in v1 |
| `enableTelemetry: false` | Telemetry is off in code |

The integration lives in [`apps/bridge/src/sources/smartspectra.ts`](apps/bridge/src/sources/smartspectra.ts):

```ts
const sdk = new mod.SmartSpectraSDK({
  apiKey: opts.apiKey,
  requestedMetrics: [...mod.breathingMetrics, ...mod.cardioMetrics, ...mod.faceMetrics],
  enableTelemetry: false,
});
sdk.on('validationStatus', (code, _ts, hint) => {
  const v = mapValidation(code, hint);
  present = v.present; quality = v.quality;
});
sdk.on('metrics', (buf) => {
  const frame = mapMetrics(mod.decodeMetrics(buf), elapsed(), 'camera', present, quality);
  opts.onFrame(frame);
});
sdk.useCamera(mod.CameraSelection.default, { width: 1280, height: 720 });
sdk.start();
```

## Consent and data handling

Camera is opt-in per session. Frames are processed in memory by the SDK on your device. Tideline stores **no video, frames, landmarks, breathing traces or vitals**; only display settings live in `localStorage`. SDK telemetry is disabled in code. No accounts, no analytics, no AI services. Ending a session drops all signal state. Tideline is a reading aid, not a medical device. Full disclosure: [`docs/privacy.md`](docs/privacy.md).

## Tech stack and why

| Choice | Why |
| --- | --- |
| React + Vite | Fast reader UI, tiny config, hash routing works on any static host |
| TypeScript everywhere | One shared `SignalFrame` contract across SDK, bridge and UI |
| Pure gesture engine | Rules are testable with synthetic streams, no camera needed |
| Node + `ws` + Express | SmartSpectra's Node SDK is the most direct desktop integration |
| Hand-written CSS | A deliberate editorial identity instead of a template |
| Vitest + Playwright | Unit coverage for signal logic, real browser flows for the reader |

## Testing

```bash
pnpm -r test        # engine, bridge (incl. real WS stream), web helpers
pnpm -r typecheck
pnpm --filter @tideline/web e2e   # Playwright: consent → read → blink → pause → end
```

unit and integration tests across the engine, bridge and web packages, plus Playwright browser flows and automated accessibility audits - all run in CI. The gesture engine also has a measured evaluation harness:

```bash
pnpm --filter @tideline/signal-engine eval
```

It runs nine scripted signal scenarios and prints the table in [`docs/eval.md`](docs/eval.md).

## Known limitations (honest list)

- This development sandbox has **no camera and no Presage API key**, so the shipped demo uses **labeled synthetic replay** through the same `SignalFrame` contract. The live path is implemented and documented; it needs hardware to run.
- Breath control is tiring over long sessions; there is a break nudge, but no fatigue study has been run.
- Expression classification varies by person; the smile gesture is best-effort and always has a blink alternative.
- No user study with people with motor impairments has been conducted for this build. The design is grounded in documented assistive patterns (switch scanning, sip-and-puff, eye tracking), not in fabricated testimonials.

## Roadmap

- User testing with assistive-technology users and an OT.
- Configurable gesture grammar and dwell-only mode.
- Sentence-level navigation and "read aloud" via local TTS.
- Native packaging (Electron/Tauri) so the camera bridge ships with the app.
- More expressions as *optional* shortcuts, only after reliability work.

## License

MIT. See [LICENSE](LICENSE).

<p align="center"><sub>Built for the Presage SmartSpectra SDK Challenge: Round Two. Not a medical device.</sub></p>
