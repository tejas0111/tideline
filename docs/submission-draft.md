---
title: "Tideline: Scroll by breathing, open links with a blink"
published: false
tags: devchallenge, presagechallenge, accessibility, typescript
---

*This is a submission for the [Presage SmartSpectra SDK Challenge: Round Two](https://dev.to/challenges/presage-2026-12-09).*

## What I Built

Tideline is a hands-free reading desk for people who find a mouse or keyboard hard to use reliably - hand tremors, RSI, spinal-cord injury, ALS, muscular dystrophy. Paste an article or open a `.txt` or `.md` file, exhale to move down the page, then blink to open the link in the ring.

**What makes it different from a page-turner:** your breath sets the pace, but the page moves in whole lines. A deeper exhale advances faster, a pause stops dead, and a held full inhale rewinds. The page behaves like a damped dial, not a scrollbar, so you always know where you are. A blink only counts after a breath-aware dwell ring has filled and latched - an ordinary attentional blink can't click a link.

## Demo

[Watch the full demo (64 s, captioned)](https://github.com/tejas0111/tideline/blob/main/docs/demo/tideline-demo.mp4) · [Watch the 52-second cut](https://github.com/tejas0111/tideline/blob/main/docs/demo/tideline-social-60s.mp4)

**The videos are screen captures of the running app driven by the labeled demo replay, not live camera capture.** The build environment had no camera and no Presage API key. The reader labels this stream **demo signals** and it flows through the same `SignalFrame` contract and gesture engine as the SmartSpectra adapter. The live adapter is real code ([`apps/bridge/src/sources/smartspectra.ts`](https://github.com/tejas0111/tideline/blob/main/apps/bridge/src/sources/smartspectra.ts)) and has three input paths: camera, recorded file (`useFile`), and browser-owned frames (`useCustomInput` / `sendFrame`).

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

## What is verified - and what is not

**Verified in the repo:** 88 Vitest tests across the protocol, gesture engine, bridge and web app; 23 Playwright flows including axe WCAG A/AA audits on nine surfaces and a 390 px mobile pass; CI (lint, typecheck, tests, build, Playwright) and a GitHub Pages deploy; an SDK surface check that verifies all 11 assumed symbols against the installed 3.5.0 declarations.

**Not yet demonstrated:** a live SmartSpectra capture end to end. No camera or API key was available while building, so the video shows the labeled replay. With a key and a consented recording, the bridge command above produces real frames and a measured summary; `TIDE_REPLAY` then replays that real session in the reader.

## Prize Categories

**Best Accessibility or Wellbeing Use.** Turning a page hands-free only helps if you can also change settings or stop. Before the camera starts, consent offers single-switch scanning with **Space** or **Enter**. Calibration actions and every sheet use the same breath-dwell grammar as the reader. The pause menu has four dwell targets: **Resume reading**, **Reading settings**, **Signal detail**, **End session**. Text size, scroll mode (continuous or one step per exhale), dwell-only commit, reduced motion, high contrast and undo gestures are adjustable - and a keyboard fallback exists for every gesture.

## Consent and Data Handling

Camera use is opt-in each session. The browser path requires the consent checkbox, **Use my camera** and browser permission. The hosted demo never requests camera access.

Tideline processes frames locally and, by default, saves or shares no video, breathing traces or vitals outside the device. Session signals stay in memory. Only preferences persist in browser storage; clear site data to remove them.

The optional developer recorder (`TIDE_RECORD`) is off by default. It writes derived signals, including vitals, to a local JSONL file until recording stops. Delete the file to remove it.

**SDK telemetry is off** (`enableTelemetry: false`). The SDK still authenticates with Presage. Tideline uses no analytics or AI services. [Privacy details](https://github.com/tejas0111/tideline/blob/main/docs/privacy.md)

Tideline is a reading aid, not a medical device. It does not diagnose, treat or make medical decisions.

## Agent Session

No transcript is included.
