---
title: "Tideline: Scroll by breathing, open links with a blink"
published: false
tags: devchallenge, presagechallenge, accessibility, typescript
---

*This is a submission for the [Presage SmartSpectra SDK Challenge: Round Two](https://dev.to/challenges/presage-2026-12-09).*

## What I Built

Tideline is a hands-free reader for people who find a mouse or keyboard hard to use reliably. Paste an article or open a `.txt` or `.md` file. Exhale to move down the page, then blink to open a highlighted link.

**What makes it different:** Your breath sets the pace, but the page moves in whole lines. A deeper exhale advances faster. When you stop, you can pick up at the next line without chasing drifting text.

## Demo

[Watch the full demo](https://github.com/tejas0111/tideline/blob/main/docs/demo/tideline-demo.mp4) · [Watch the 60-second cut](https://github.com/tejas0111/tideline/blob/main/docs/demo/tideline-social-60s.mp4)

**Both videos show synthetic replay, not live camera capture.** The build environment had neither a camera nor a Presage API key. The reader labels the replay **demo signals**. It uses the same gesture engine as the SmartSpectra adapter linked below.

## Code

[GitHub repository and setup instructions](https://github.com/tejas0111/tideline) · [SmartSpectra adapter](https://github.com/tejas0111/tideline/blob/main/apps/bridge/src/sources/smartspectra.ts)

The suite includes 86 Vitest tests and 23 Playwright flows. Those flows include axe checks across nine surfaces, with an extra pass for the high-contrast reader.

## Try It

1. [Open Tideline](https://tejas0111.github.io/tideline) → **Open the reader** → **Try with demo signals**. No camera or key required.
2. Press **D** for **Signal detail** to see how the breath trace affects scrolling. **↑/↓** simulate breath, **Space** selects, **B** goes back and **P** pauses.
3. For camera input, follow the repository’s local setup with a webcam, the SmartSpectra Node SDK and a Presage API key. Choose **Use my camera** after checking the consent box.

## How It Responds to Human Signals

The local Node bridge requests SmartSpectra’s breathing, cardio and face metrics. It decodes `metrics` packets, combines them with `validationStatus` and sends each `SignalFrame` to the browser over WebSocket.

- **Breath:** Calibration maps your breathing range. The engine uses the slope of the breathing trace to set scroll speed and direction.
- **Blink:** A ring fills while focus stays on a target. Once armed, a blink selects it. Dwell-only mode lets you wait instead. A long blink pauses reading.
- **Smile or double blink:** Both can undo navigation. **Undo gestures are off by default** because ordinary expressions can trigger them.
- **Presence and quality:** Losing face detection pauses reading after a delay. Poor signal quality blocks scrolling and selection.

## Prize Categories

**Best Accessibility or Wellbeing Use.** Turning a page hands-free only helps if you can also change settings or stop. Before the camera starts, consent offers single-switch scanning with **Space** or **Enter**. Calibration actions and sheets support breath-based dwell. The pause menu has four dwell targets: **Resume reading**, **Reading settings**, **Signal detail** and **End session**. Keyboard controls are available throughout.

## Consent and Data Handling

Camera use is opt-in each session. The browser camera path requires the consent checkbox, **Use my camera** and browser permission. The hosted demo never requests camera access.

Tideline processes frames locally and, by default, saves or shares no video, breathing traces or vitals outside the device. Session signals stay in memory. Only preferences persist in browser storage; clear site data to remove them.

The optional developer recorder (`TIDE_RECORD`) is off by default. It writes derived signals, including vitals, to a local JSONL file until recording stops. Delete the file to remove it.

**SDK telemetry is off** (`enableTelemetry: false`). The SDK still authenticates with Presage. Tideline uses no analytics or AI services. [Privacy details](https://github.com/tejas0111/tideline/blob/main/docs/privacy.md)

Tideline is a reading aid, not a medical device. It does not diagnose, treat or make medical decisions.

## Agent Session

No transcript is included.
