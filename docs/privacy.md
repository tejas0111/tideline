# Privacy and data handling

Tideline is a camera app, so this page is deliberately specific.

## Consent

- The camera is off until you choose **Use my camera** and tick the consent box. Demo mode never touches the camera.
- You can pause, end the session, or leave the page at any time. Ending a session drops all signal state.
- The UI shows a source chip (`live camera` / `demo signals`) and a quality indicator at all times.

## What is processed

Camera frames are passed to the SmartSpectra SDK, which runs **in memory on your device** and derives breathing traces, blink and expression events, presence, and pulse/HRV estimates. Tideline's gesture engine consumes those derived signals.

In camera mode the browser captures frames from your camera and sends them over localhost to the local bridge, which hands them to the SDK's custom-input API. They stay on your machine: the bridge binds to 127.0.0.1 and rejects non-local origins. The browser's own permission prompt is the consent gate.

## What is stored

- **Nothing from the camera.** No video, images, landmarks, breathing traces or vitals are written to disk or sent to a server by Tideline.
- **Settings only:** text size, breath sensitivity, direction, reduced motion, contrast, gesture and dwell preferences - in this browser's `localStorage`. Clear site data to remove them.
- **Nothing from the camera by default.** The signal bridge has an opt-in developer recorder (`TIDE_RECORD`), off unless a developer explicitly sets it. It writes the outgoing signal stream (breath, blink, pulse, HRV frames) to a local JSONL file for replay. Tideline never enables it; the file stays on your machine until you delete it.
- Calibration values live in memory for the session and are discarded when it ends.

## What is shared

Nothing. Tideline has no account, no analytics, no ads, and no server-side storage. Signals travel only from the SDK bridge on your own machine to the reader in your browser over localhost. There is no optional AI service in the loop.

## SDK telemetry

SmartSpectra telemetry is **disabled in code** (`enableTelemetry: false`). For transparency: when enabled, the SDK sends aggregate session summaries and device-readiness diagnostic reports (SDK/runtime versions, performance counts, validation-state counts, device model and platform context, wall-clock timestamps) to Presage over an authenticated, TLS-pinned channel. It does not send raw video or measured vitals. Authenticated requests can be correlated with an account or device. Readiness reports can contain free-text diagnostics and paths. Presage's [telemetry documentation](https://presagetech.com/docs/smartspectra-sdk/telemetry-and-privacy) covers retention and opt-out. Tideline disables it.

If you run the bridge with your own API key, the SDK still authenticates to Presage for authorization. That request is between your machine and Presage, governed by their privacy policy; no signal data is stored by Tideline.

## Retention and deletion

There is nothing to retain. End the session; the derived signals are gone. Browser settings persist until you clear them.

## What Tideline is not

Tideline is a reading aid, not a medical device. It does not diagnose, treat, or make medical decisions, and its pulse or breathing numbers are for orientation only. It is not a monitoring tool: it only runs while you are sitting in front of it, with the camera visibly on, and it has no background mode.

## Contact

Questions or a privacy concern: open an issue at <https://github.com/tejas0111/tideline/issues>.
