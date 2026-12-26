# Tideline — one-page spec

## Problem

Millions of people can read but cannot reliably use a mouse or keyboard: hand tremors, RSI, spinal-cord injury, ALS, muscular dystrophy, post-stroke weakness. Existing hands-free options are expensive eye trackers, binary switch scanning, tube-based sip-and-puff hardware, or voice control that fails in shared spaces or with speech differences. Almost every laptop already has a camera, and almost everyone can breathe.

## Target user

**Primary:** an adult with limited hand mobility who reads long-form text on a laptop and wants to browse without asking for help. **Secondary:** anyone reading hands-free while eating, holding a child, or resting their wrists; clinicians and carers setting up a session *with* the reader.

## The single core workflow

1. **Consent** → choose camera or demo signals.
2. **Calibrate** (~20 s) → inhale, exhale, blink twice. Tideline learns *your* ranges.
3. **Read** → an article fills the screen. Breath scrolls it continuously: a deeper exhale moves faster, a pause stops it, a held full inhale pulls back.
4. **Act** → the next link/button in reading order gets a focus ring. A blink opens it once armed.
5. **Undo** → a smile goes back (opt-in, off by default). Look away and everything pauses.

## The "aha" moment

> Halfway through an article, the reader takes a deeper breath and the page glides forward; a link slides under the focus ring, one blink opens it, and, with undo enabled, a smile returns them exactly where they left. No hands. No dedicated controller. No video leaving the laptop.

## Why the SDK is load-bearing

Without SmartSpectra there is no continuous control channel: the breathing waveform supplies scroll velocity and direction; blink detection commits actions; expression classification provides optional undo; face landmarks detect look-away; validation status gates every action; cardio quality is shown, never used to decide. Removing the SDK removes the product.

## Consent & data (summary)

Camera is opt-in per session. Frames are processed in memory by the SDK on the device; Tideline stores no video, landmarks or vitals by default. Only settings (sensitivity, text size) persist in localStorage. SDK telemetry is disabled (`enableTelemetry: false`). The recap chart can be saved explicitly. Full text in `docs/privacy.md`.

## Scope cut line (v1)

**In:** hands-free reading of pasted/bundled articles; breath scroll; blink select; opt-in double-blink and smile back; look-away pause; calibration; quality gating; keyboard fallback; demo replay; docs; privacy page; bridge with real SDK path; tests.

**Out (below the line):** arbitrary web browsing inside Tideline, typing/dictation, multi-user profiles, cloud sync, mobile SDK, arbitrary gesture remapping, audio cues beyond optional clicks, medical or diagnostic features of any kind.

## Success criteria

- A first-time visitor understands the product in 5 seconds and can drive the demo in 10.
- A judge can see the SDK integration in the repo (bridge source) and in the video (bridge log + signal HUD).
- Every gesture path is unit-tested against synthetic streams; the main flow has an end-to-end browser test.
- `pnpm install && pnpm dev` works from a fresh clone; demo mode needs no camera, no key, no network.
