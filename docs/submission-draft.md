---
title: "Tideline: Scroll by breathing, open links with a blink"
published: false
tags: devchallenge, presagechallenge, accessibility, typescript
---

*This is a submission for the [Presage SmartSpectra SDK Challenge: Round Two](https://dev.to/challenges/presage-2026-12-09).*

## What I Built

Tideline is a hands-free reading desk for people who find a mouse or keyboard hard to use reliably - hand tremors, RSI, spinal-cord injury, ALS, muscular dystrophy. Paste an article or open a `.txt` or `.md` file, exhale to move down the page, then blink to open the link in the ring.

![Tideline cover: your hands are the bottleneck](https://raw.githubusercontent.com/tejas0111/tideline/main/docs/assets/cover.png)

**What makes it different from a page-turner:** your breath sets the pace, but the page moves in whole lines. A deeper exhale advances faster, a pause stops dead, and a held full inhale rewinds. The page behaves like a damped dial, not a scrollbar, so you always know where you are. A blink only counts after a breath-aware dwell ring has filled and latched - an ordinary attentional blink can't click a link.

## Demo

[Watch the full demo (64 s, captioned)](https://github.com/tejas0111/tideline/blob/main/docs/demo/tideline-demo.mp4) · [Watch the 52-second cut](https://github.com/tejas0111/tideline/blob/main/docs/demo/tideline-social-60s.mp4)

**The videos are screen captures of the running app driven by the labeled demo replay, not a live webcam.** The build VM has no camera. The reader labels the replay **demo signals** and it flows through the same `SignalFrame` contract and gesture engine as the SmartSpectra adapter; real SmartSpectra output from a recorded CC BY 4.0 clip is measured and committed in the section below. The live adapter is real code ([`apps/bridge/src/sources/smartspectra.ts`](https://github.com/tejas0111/tideline/blob/main/apps/bridge/src/sources/smartspectra.ts)) and has three input paths: camera, recorded file (`useFile`), and browser-owned frames (`useCustomInput` / `sendFrame`).

## Code

[GitHub repository and setup instructions](https://github.com/tejas0111/tideline) · [SmartSpectra adapter](https://github.com/tejas0111/tideline/blob/main/apps/bridge/src/sources/smartspectra.ts) · [SDK integration notes](https://github.com/tejas0111/tideline/blob/main/docs/sdk-integration.md)

`pnpm install && pnpm dev` runs the demo with no hardware. The bridge prints a measured capture summary (frames, seconds, blinks, smiles, median breathing rate and pulse) when a live or recorded run ends.

## Try It

1. [Open Tideline](https://tejas0111.github.io/tideline) → **Open the reader** → **Try with demo signals**. No camera or key required.
2. Press **D** for **Signal detail** to see the decision chain: breath level, slope, scroll target, blink duration, quality gate, fps. **↑/↓** simulate breath, **Space** selects, **B** goes back, **P** pauses.
3. For live input: install `@smartspectra/node-sdk` in `apps/bridge` and set `SMARTSPECTRA_API_KEY`. For a recorded clip, set `SMARTSPECTRA_VIDEO=/path/clip.mp4` with `TIDE_SOURCE=camera`; add `TIDE_RECORD=session.jsonl` to save the derived frames and replay them later with `TIDE_REPLAY`.

## How It Responds to Human Signals

The local Node bridge requests SmartSpectra's **breathing, cardio and face** metric bundles with `enableTelemetry: false`. It decodes `metrics` packets and `validationStatus`, maps them to one `SignalFrame`, and sends it to the browser over a localhost WebSocket.

- **Breath:** calibration maps your own range; the slope of the breathing trace sets scroll speed and direction. Scrolling accumulates into line-locked steps.
- **Blink:** a ring fills while focus stays on a target near the reading band. Once armed it stays armed until the blink, a focus change or a lost signal. Dwell-only mode replaces the blink with a deliberate hold for people who cannot blink reliably. A long blink pauses.
- **Smile or double blink:** both can undo navigation. **Undo gestures are off by default** because ordinary expressions can trigger them.
- **Presence and quality:** losing the face pauses reading after a delay; poor signal quality blocks scrolling and selection; dropped breath traces hold the last level instead of guessing.

## What went wrong while building it

Four real problems, measured and fixed:

1. **The demo could never arm the ring.** A probe over 40 s of the demo stream found only **2.1 s** where the page was both still and not inhaling - the ring peaked at 0.22 and blink-to-open never fired. Fix: the motion threshold went from 0.12 to 0.35 and the armed ring now latches. A Playwright flow asserts the ring arms in demo mode.
2. **A dropped breath trace created an exhale.** When both chest and abdomen were missing, the engine re-normalized the already-normalized last level, collapsing it to 0 and fabricating an exhale. Fix: hold the last level until a trace returns; unit test added.
3. **Dwell-only code closed its own Settings sheet.** An open sheet exposed only its Close button as a dwell target. Fix: sheets are breath-scanned end to end - a completed exhale moves to the next control, a steady breath arms, a blink commits, and the focused control scrolls into view. The typing sheet is excluded so a draft cannot be dismissed mid-typing.
4. **A sheet blink could act twice, and the article kept scrolling behind a sheet.** Fix: a 250 ms minimum exhale, a 2.5 s post-commit cooldown, blink suppression after a sheet commit, and the article neither scrolls nor commits while a sheet is open.

## What the real SDK measured

I ran the SDK on a real person: a 35-second clip of subject 1024 from the MCD-rPPG dataset (CC BY 4.0, Egorov et al., ACM Multimedia 2025), fed through `useFile()` by the bridge with `enableTelemetry: false` on a headless Linux VM.

| Measured by SmartSpectra | Value |
| --- | --- |
| Frames delivered | 863 over 28.7 s |
| Face present | 863 / 863 |
| Chest breathing trace | 761 / 863 frames |
| Blink onsets | 21 |
| Smile onsets | 13 |
| Breathing rate | median 19.8 /min (14 packets) |
| Pulse | median 58.2 bpm (20 packets) |
| SDK validation | "Ready" for the first 120 frames (4.0 s), then "Frame rate is low - close other apps" for the rest on this VM |

The recorded session is committed as [`docs/demo/real-session.jsonl`](https://github.com/tejas0111/tideline/blob/main/docs/demo/real-session.jsonl) - derived signals only, no video - with its attribution in [`docs/demo/DATASET.md`](https://github.com/tejas0111/tideline/blob/main/docs/demo/DATASET.md). Replay it through the bridge and reader with `TIDE_REPLAY=docs/demo/real-session.jsonl`. This exercises the adapter, protobuf decode and mapping on a real face. The frame-rate warning is why the demo video uses the labelled replay rather than this capture, and why the engine gates actions on signal quality rather than trusting every frame.

## What is verified - and what is not

**Verified in the repo:** 102 Vitest tests across the protocol, gesture engine, bridge and web app; 23 Playwright flows including axe WCAG A/AA audits on nine surfaces and a 390 px mobile pass; CI (lint, typecheck, tests, build, Playwright) and a GitHub Pages deploy; an SDK surface check that verifies all 11 assumed symbols against the installed 3.5.0 declarations.

**Not yet demonstrated:** a live webcam session in real time - the build VM has no camera. The video therefore shows the labelled demo replay; the real SDK run above is from a recorded clip.

## Prize Categories

**Best Accessibility or Wellbeing Use.** Turning a page hands-free only helps if you can also change settings or stop. Before the camera starts, consent offers single-switch scanning with **Space** or **Enter**. Calibration steps are measured from your own signal - the inhale step ticks when your breath turns around, the exhale step when the out-breath ends, the blink step counts real blinks - with a visible checklist and a live breathing-in / breathing-out readout. **Try with demo signals** runs the same measured calibration on the demo stream, so the whole flow can be seen without a camera. Calibration actions and every sheet use the same breath-dwell grammar as the reader. The pause menu has four dwell targets: **Resume reading**, **Reading settings**, **Signal detail**, **End session**. A small self-view shows your framing while the camera is live, and a **How to control the page** panel explains the gestures on first visit. Text size, scroll mode (continuous or one step per exhale), dwell-only commit, reduced motion, high contrast and undo gestures are adjustable - and a keyboard fallback exists for every gesture.

## Consent and Data Handling

Camera use is opt-in each session. The browser path requires the consent checkbox, **Use my camera** and browser permission. The hosted demo never requests camera access.

Tideline processes frames locally and, by default, saves or shares no video, breathing traces or vitals outside the device. Session signals stay in memory. Only preferences persist in browser storage; clear site data to remove them.

The optional developer recorder (`TIDE_RECORD`) is off by default. It writes derived signals, including vitals, to a local JSONL file until recording stops. Delete the file to remove it.

**SDK telemetry is off** (`enableTelemetry: false`). The SDK still authenticates with Presage. Tideline uses no analytics or AI services. [Privacy details](https://github.com/tejas0111/tideline/blob/main/docs/privacy.md)

Tideline is a reading aid, not a medical device. It does not diagnose, treat or make medical decisions.

## Agent Session

No transcript is included.
