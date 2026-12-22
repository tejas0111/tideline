# For judges

One page mapping the three official criteria to what actually exists, where to see it, and what this build cannot show. Nothing below is a claim without a pointer.

## Try it in 60 seconds

- **Live demo, no camera:** [4173-agrij76ilu7td2ow75y7y46w24.instabox.tech](https://4173-agrij76ilu7td2ow75y7y46w24.instabox.tech) → **Open the reader** → **Try with demo signals**.
- **Keyboard:** arrows simulate breath, <kbd>Space</kbd> opens, <kbd>B</kbd>/<kbd>F</kbd> back/forward, <kbd>P</kbd> pause menu, <kbd>D</kbd> signal detail, <kbd>Esc</kbd> session recap.
- **With a camera + Presage key:** `pnpm install && pnpm dev`, then choose **Use my camera** (see the README). The browser asks for permission and streams frames to the local bridge.

## Use of underlying technology

| Evidence | Where |
| --- | --- |
| Real SDK client: `breathingMetrics` + `cardioMetrics` + `faceMetrics`, `enableTelemetry: false`, metric/validation/processing/error events | `apps/bridge/src/sources/smartspectra.ts` |
| Three input paths: native camera, video file, and **browser-owned frames via `useCustomInput()` + `sendFrame()`** | same file |
| Protobuf → `SignalFrame` mapping, including the numeric `ExpressionType` enum and 0-100 confidence scale | `apps/bridge/src/mapping.ts` (+ 8 mapping tests) |
| Breath drives continuous, calibrated, line-locked scrolling; blink commits behind a breath-aware dwell; smile undoes when enabled; presence gates | `packages/signal-engine/src/engine.ts` with a comprehensive unit suite |
| Measured evaluation: nine scenarios with invariants | `docs/eval.md`, `packages/signal-engine/eval/harness.ts` |
| ~97% statement coverage of the engine | `pnpm --filter @tideline/signal-engine coverage` |
| Integration reference | `docs/sdk-integration.md` |

**Not shown:** live SmartSpectra output. This build environment has no camera and no Presage API key, so every demo frame is clearly labeled replay. With hardware: `pnpm add @smartspectra/node-sdk --filter @tideline/bridge`, set `SMARTSPECTRA_API_KEY`, run `pnpm dev`, choose **Use my camera**.

## Usability and user experience

| Evidence | Where |
| --- | --- |
| Consent → calibration → reader → session recap, with empty/loading/error states | `apps/web/src` |
| Keyboard fallback for every gesture; focus-trapped dialogs; breath-scanned pause menu with hands-free settings | `Reader.tsx`, `useModal.ts` |
| Text scale to 1.5x, high contrast, reduced motion, dwell-only commit, undo gestures off, tunable dwell | Settings sheet |
| Automated WCAG A/AA audits on nine surfaces plus a 390px mobile audit | `apps/web/e2e/a11y.spec.ts`, `mobile.spec.ts` |
| Camera permission flow with a local self-view and honest fallbacks | `useSignalStream.ts`, `CameraPreview.tsx` |

**Not shown:** a study with motor-impaired readers. The design follows documented assistive patterns; it is not user-validated.

## Originality and creativity

- A four-verb grammar chosen by signal bandwidth: **Move** (breath), **Commit** (blink), **Undo** (smile / double blink), **Wait** (looking away).
- **Line-locked detents** instead of pixel drift, a **breath-aware dwell ring** that drains on inhale or motion, and per-user calibration of breath range and blink duration.
- A **session tide chart** drawn from your own breath, and a **signal detail** panel that shows the decision chain rather than a dashboard of numbers.
- It is an input system for people who cannot use their hands - not a vitals dashboard, not a game. It builds on switch scanning and sip-and-puff by design, and removes their hardware.

## Honest limitations

- No target-user testing yet.
- The live SDK pipeline could not run in this sandbox; the repo makes it three commands away.
- Camera mode needs a local Node bridge (the hosted site is demo-only by design).
- Breath control is tiring over long sessions; there is a break nudge, a pause menu, and dwell-only mode.
