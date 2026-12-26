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

**Live site:** https://tejas0111.github.io/tideline · **Docs:** https://tejas0111.github.io/tideline/#/docs/getting-started

[![Watch the 64-second demo](docs/demo/poster.webp)](docs/demo/tideline-demo.mp4) · [Demo video (MP4, captioned)](docs/demo/tideline-demo.mp4)

**Judging this?** Start with [`docs/judging-guide.md`](docs/judging-guide.md) - one page mapping each official criterion to evidence in the repo.

---

## The problem

Tremor, pain or limited hand mobility can make scrolling and selecting links difficult. Tideline uses a laptop camera to offer another way to read, without requiring voice commands or a dedicated eye tracker.

## What Tideline does

- **Breath moves the page.** The SmartSpectra breathing waveform drives a line-locked scroll: a deeper exhale advances faster, a pause stops dead, a held full inhale rewinds. Calibration maps *your* range instead of a default.
- **A blink commits.** The focus ring sits on a link near the reading band; once the ring is armed, one blink opens it. A long blink pauses. With undo gestures on, two quick blinks (or a smile) go back.
- **Looking away pauses.** Face presence gates every action. Poor light or no face means no motion and no clicks - Tideline stops instead of guessing.
- **Bring your own text.** Paste an article or open a `.txt` or `.md` file. Use **Listen** for browser speech synthesis.
- **Show your work.** A Signal detail panel exposes the decision chain (breath level, slope, scroll target, blink duration, gate reason, fps), so you can see exactly why an action happened - or didn't.

Pulse is shown for context only. Neither pulse nor HRV controls the reader.

## Quick start

The [hosted demo](https://tejas0111.github.io/tideline/) runs without a camera or key. For local development, use Node.js 22 and pnpm 12.15.0 to match CI (the project declares Node.js 20 or newer).

```bash
git clone https://github.com/tejas0111/tideline.git
cd tideline
pnpm install
pnpm dev
```

Open http://localhost:5173, press **Open the reader**, and choose **Try with demo signals**. The demo runs through calibration on the demo stream (or press **Skip calibration**) and needs no camera or API key.

### Live camera mode

```bash
pnpm add @smartspectra/node-sdk@^3.5.0 --filter @tideline/bridge
export SMARTSPECTRA_API_KEY="your-key"   # https://physiology.presagetech.com
pnpm --filter @tideline/bridge check:sdk
pnpm dev
```

Open the local reader, check the consent box and choose **Use my camera**. The browser requests permission and sends frames to the local bridge on port 8787. The SDK check reads declarations only; it skips if the optional SDK is absent. See [SDK integration](docs/sdk-integration.md) for native camera and file input.

### Record and replay bridge signals

With the SDK and key configured, run `TIDE_RECORD=session.jsonl pnpm dev` and start a local camera session. The bridge appends outgoing signal frames, including any fallback frames, to `apps/bridge/session.jsonl`. Keep this file private.

After stopping the server, run `TIDE_REPLAY=session.jsonl pnpm --filter @tideline/bridge dev` without a key. Connect a WebSocket client to `ws://127.0.0.1:8787/signals` to receive the replay. **Try with demo signals** always uses the browser's built-in synthetic stream.

### Keyboard fallback

Up and down arrows simulate breath, <kbd>Space</kbd> is a blink, <kbd>B</kbd> back, <kbd>F</kbd> forward, <kbd>S</kbd> back (simulated smile), <kbd>P</kbd> pause, <kbd>D</kbd> signal detail, <kbd>Esc</kbd> session recap.

## Architecture

```mermaid
flowchart LR
    Cam["Camera / video file"] --> SDK["SmartSpectra SDK<br/>breathing · blink · expression · pulse"]
    SDK --> Bridge["apps/bridge<br/>Node WebSocket service"]
    Bridge -->|"SignalFrame JSON stream"| Web["apps/web<br/>React reader"]
    Demo["Synthetic demo"] --> Web
    Replay["JSONL replay"] --> Bridge
    Web --> Engine["packages/signal-engine<br/>calibration · gestures · focus ladder"]
    Engine --> UI["Reader UI<br/>line-locked scroll · ring · actions"]
    UI --> Store["localStorage<br/>settings only"]
```

- `packages/signal-engine` - pure TypeScript state machine (breath normalization, blink classification, smile latch, presence gating, focus selection). No DOM, no camera, tested with synthetic signals.
- `apps/bridge` - the real SmartSpectra integration: requests breathing + cardio + face metrics, disables telemetry, maps protobuf metrics and validation status to one `SignalFrame` contract, and serves it over WebSocket. Camera frames can come from the SDK's own camera or from the browser, which asks for permission and streams RGBA frames into the SDK's custom-input API.
- `apps/web` - landing, consent, calibration, the reader, docs and privacy pages.

## How it uses SmartSpectra

| SDK capability | Tideline use |
| --- | --- |
| Chest/abdomen breathing trace | Continuous scroll velocity and direction |
| Breathing rate | Breathing rate display |
| Blink detection | Select the focused target |
| Expression classification | Smile = back (undo gestures are opt-in) |
| Validation status (face presence) | Look-away pause, quality hints |
| Pulse rate | Shown in the HUD as context; HRV is decoded but not displayed |
| `enableTelemetry: false` | Telemetry is off in code |

The integration lives in [`apps/bridge/src/sources/smartspectra.ts`](apps/bridge/src/sources/smartspectra.ts).

## Consent and data handling

Camera use is opt-in. The SDK processes frames on your device with telemetry disabled and authenticates with Presage. The reader stores settings in `localStorage`. You can explicitly save a recap chart; the developer recorder is off by default. Tideline is a reading aid, not a medical device. See [Privacy](docs/privacy.md).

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
pnpm lint
pnpm -r typecheck
pnpm -r test
pnpm --filter @tideline/web exec playwright install chromium
pnpm e2e
```

CI runs unit and integration tests, browser flows and automated accessibility checks. To evaluate the gesture engine separately:

```bash
pnpm --filter @tideline/signal-engine eval
```

It runs nine scripted signal scenarios and prints the table in [`docs/eval.md`](docs/eval.md).

## Real SDK capture

The adapter has been exercised against real SmartSpectra output: a 35 s clip of a subject from the
[MCD-rPPG dataset](https://huggingface.co/datasets/kyegorov/mcd_rppg) (CC BY 4.0) was fed through
`useFile()` on a headless Linux VM. The SDK delivered 863 frames over 28.7 s with the face present
throughout, the chest breathing trace in 761 frames, 21 blink onsets, 13 smile onsets, a median
breathing rate of 19.8 /min and a median pulse of 58.2 bpm. Validation was "Ready" for the first
4 s, then "Frame rate is low" on that VM - which is why the reader gates on quality. The derived
session is committed as [`docs/demo/real-session.jsonl`](docs/demo/real-session.jsonl) and replays
with `TIDE_REPLAY`; attribution is in [`docs/demo/DATASET.md`](docs/demo/DATASET.md).

## Known limitations

- The demo video uses labeled synthetic signals; the real run above is from a recorded clip, not a live webcam. Live capture requires a local bridge, supported camera and Presage API key.
- On the headless VM the SDK flagged low frame rate after 4 s of the recorded clip; a workstation with a real camera was not tested here.
- Breath control may be tiring over long sessions; there is a break nudge, but no fatigue study has been run.
- Expression classification varies by person; the smile gesture is best-effort and always has a blink alternative.
- No user study with people with motor impairments has been conducted for this build. The design is grounded in documented assistive patterns (switch scanning, sip-and-puff, eye tracking).

## Roadmap

- User testing with assistive-technology users and an OT.
- Additional gesture customization.
- Sentence-level navigation.
- Native packaging (Electron/Tauri) so the camera bridge ships with the app.
- More expressions as *optional* shortcuts, only after reliability work.

## Project resources

[Changelog](CHANGELOG.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md)

## License

MIT. See [LICENSE](LICENSE).

<p align="center"><sub>Built for the Presage SmartSpectra SDK Challenge: Round Two. Not a medical device.</sub></p>
