# DEV submission draft

> Template-compliant. Do not publish until the video and repo links are final.

---

**Title:** Tideline: I read a whole article without touching anything

**Tags:** `#devchallenge` `#presagechallenge` `#accessibility` `#typescript`

**Cover image:** `docs/assets/cover.png`

---

*This is a submission for the [Presage SmartSpectra SDK Challenge: Round Two](https://dev.to/challenges/presage-2026-12-09).*

## What I Built

**Tideline is a hands-free reading desk.** Your breath scrolls the page, a blink opens the focused link, a smile goes back, and looking away pauses everything. It is built for people who can read but cannot reliably use a mouse or keyboard - tremor, RSI, spinal cord injury, ALS, muscular dystrophy - and for anyone reading while their hands are busy.

What makes it different from a breath toy:

- **Continuous, calibrated breath control.** The SmartSpectra breathing waveform drives velocity, not a binary trigger. A short calibration (about 16 seconds) maps your own inhale/exhale range; a deeper exhale moves faster and a pause stops dead.
- **Line-locked movement.** Breath accumulates into reading-line detents, so the page glides like a damped dial instead of drifting. It is the difference between a scrollbar and a steering wheel.
- **A complete gesture grammar.** Breath moves, blink commits, long blink pauses, look-away waits; smile or double-blink can undo (off by default, since ordinary expressions can fire them). The ring shows what a blink will open, and it visibly arms before a blink counts.
- **Honest failure.** No face or bad light means no motion and no clicks. It never guesses.
- **Show your work.** A Signal detail panel exposes the live decision chain - breath level, slope, scroll target, blink duration, gate reason, fps - so you can see exactly why an action happened or didn't.
- **Bring your own text.** Paste an article or open a `.txt`/`.md` and read it hands-free.
- **A session artifact, not a dashboard.** Ending a session draws your reading's tide chart from your own breath - time, breaths, links opened - and it is never saved unless you choose to keep it.
- **Accessibility is tested, not claimed.** Automated axe audits cover the landing page, consent, calibration, reader, signal panel, recap, docs and privacy page with zero WCAG A/AA violations.
- **Adjustable to the person.** Text size, breath sensitivity, direction, reduced motion, a real high-contrast mode, undo gestures on/off, and a **dwell-only commit** for people who cannot blink reliably.
- **Hands-free from the first screen.** Consent runs on a single-switch scan (Space or Enter is the whole switch), calibration's actions and every sheet use the same dwell grammar as the reader, and the pause screen is itself a breath-scanned menu - so the session can be started and ended without hands.
- **Never trapped.** The sheets and menus trap focus and close with Escape, and there is always a keyboard fallback.

## Demo

[Demo video (75 s, captioned)](https://github.com/tejas0111/tideline/blob/main/docs/demo/tideline-demo.mp4) · [60 s cut](https://github.com/tejas0111/tideline/blob/main/docs/demo/tideline-social-60s.mp4) · [Live site](https://4173-agrij76ilu7td2ow75y7y46w24.instabox.tech) · [Source](https://github.com/tejas0111/tideline)

The video is a real screen capture of the running app. **This build environment has no camera and no Presage API key**, so the signals in the video come from Tideline's deterministic replay - clearly labeled "demo signals" in the UI - flowing through the exact same `SignalFrame` contract and gesture engine as the live SDK path. The live adapter is real code in the repo; with a camera and a key you can run it in three commands (README).

Record once, replay forever: the bridge can record a real session to JSONL (`TIDE_RECORD`) and replay it later with no camera or key (`TIDE_REPLAY`), so one genuine capture becomes a genuine demo.

## Code

https://github.com/tejas0111/tideline

Monorepo: `packages/signal-engine` (pure TypeScript gesture engine with a comprehensive unit suite), `apps/bridge` (SmartSpectra adapter + WebSocket service), `apps/web` (React reader, landing, docs). Setup instructions are in the README; the demo runs with `pnpm install && pnpm dev` and needs no hardware.

## Try It

- **Live demo, no camera:** [4173-agrij76ilu7td2ow75y7y46w24.instabox.tech](https://4173-agrij76ilu7td2ow75y7y46w24.instabox.tech) → **Open the reader** → **Try with demo signals**.
- **Judges' map:** [`docs/judging-guide.md`](https://github.com/tejas0111/tideline/blob/main/docs/judging-guide.md) ties each criterion to evidence in the repo.
- **Local:** `pnpm install && pnpm dev` → http://localhost:5173 → **Try with demo signals**.
- **Keyboard fallback:** arrows simulate breath, <kbd>Space</kbd> opens, <kbd>B</kbd> back, <kbd>F</kbd> forward, <kbd>S</kbd> smile, <kbd>P</kbd> pauses, <kbd>D</kbd> opens Signal detail.
- **With a camera and a Presage key:** `pnpm add @smartspectra/node-sdk --filter @tideline/bridge`, then `SMARTSPECTRA_API_KEY=... TIDE_SOURCE=camera pnpm dev`, and choose **Use my camera**.

## The interaction model

Tideline is built on a four-verb grammar, and each verb is mapped to the signal with the right bandwidth:

| Verb | Signal | Why that signal |
| --- | --- | --- |
| **Move** | breath | Continuous, analog, quiet, and available to almost everyone |
| **Commit** | blink | Discrete, fast, hard to mistake for anything else |
| **Undo** | smile or double blink (opt-in) | Deliberately different from commit, and low effort |
| **Wait** | looking away | Presence is the safety channel: nothing commits without a face |

The ring fills with breath-aware dwell before a blink counts, the page advances in reading-line detents rather than pixels, and nothing commits while the face is gone, the light is bad, or the session is paused. That is the whole product, and it is why the camera is load-bearing rather than decorative.

## How It Responds to Human Signals

Tideline requests the SmartSpectra **breathing**, **cardio** and **face** metric bundles:

| Live signal | How the app responds |
| --- | --- |
| Chest/abdomen breathing trace | Continuous scroll velocity and direction, accumulated into line steps |
| Blink detection | Commits the focused reading target (with a breath-aware dwell ring so an involuntary blink cannot click) |
| Expression classification | A smile undoes the last navigation when undo gestures are enabled |
| Face presence / validation status | Look-away pauses; poor quality freezes actions; hints are shown |
| Breathing rate, pulse | Shown in the HUD for context only - never used to decide anything. HRV is decoded but not displayed in v1. |

Integration: `apps/bridge/src/sources/smartspectra.ts` constructs `SmartSpectraSDK` with `[...breathingMetrics, ...cardioMetrics, ...faceMetrics]` and `enableTelemetry: false`, subscribes to `metrics` and `validationStatus`, decodes protobuf packets with `decodeMetrics`, and maps them to a single `SignalFrame` type consumed by the browser over WebSocket. The pure engine (`packages/signal-engine`) normalizes the breath trace, measures slope over a 600 ms window, gates on presence and quality, debounces and classifies blinks, latches smiles, and picks the focus target with hysteresis.

## Prize Categories

**Best Accessibility or Wellbeing Use.** Tideline is for people who can read but cannot use their hands reliably. It addresses input, not diagnosis: the camera is the only sensor, the interaction is breath + blink + expression, and the design borrows proven assistive patterns (switch scanning's focus-then-commit model, sip-and-puff's breath channel) while removing their hardware. Usability work includes 44px+ targets, a keyboard fallback, reduced motion, high contrast, visible pause/end, and honest signal-quality states. It is explicitly not a medical device.

## Consent and Data Handling

Camera use is opt-in per session, behind a consent screen with a checkbox. Frames are processed in memory by the SmartSpectra SDK on your machine (the browser sends them only to the local bridge). Tideline stores **no video, frames, landmarks, breathing traces or vitals**; only display settings persist in `localStorage`. Calibration lives in memory and is discarded at session end. Nothing is shared; there is no account, analytics, or AI service. **SDK telemetry is disabled in code** (`enableTelemetry: false`); for transparency, when enabled the SDK sends aggregate session summaries and device-readiness diagnostics (not raw video or vitals) to Presage over an authenticated channel, and authenticated requests can be correlated with an account/device. Full disclosure: `docs/privacy.md`. No diagnosis or treatment claims are made.

## Agent Session

Not included in this draft (optional). If added later: curate the transcript, remove paths/keys, and make it public before publishing.
