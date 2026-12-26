# SDK capability map

From the official SmartSpectra v3.5.0 docs (Node.js guide, metrics guide, API reference, telemetry page), read 2026-12-21.

| SDK capability | What it actually gives you | Reliable enough for UX? | Tideline use |
| --- | --- | --- | --- |
| Chest/abdomen breathing traces | Continuous waveform samples | Yes, the strongest signal; needs a stable frame rate | **Primary input**: scroll velocity & direction |
| Breathing rate | Rate sample | Yes, slower | HUD + calibration baseline |
| Pulse rate | Measurement with confidence | Yes | HUD, calm-state hint |
| HRV (rmssd, meanNn, sdnn, baevsky, stable) | Per-beat aggregates | Only when `stable`; noisy in short sessions | Display only, never drives actions |
| Face landmarks | Face points | Yes | Presence / look-away detection, framing |
| Blinking detection | Per-frame detected flag | Yes, but single-frame events need debouncing | **Click / confirm** |
| Talking detection | Per-frame detected flag | Yes | Auto-pause scroll while speaking |
| Expressions | Expression classification | Best-effort; varies by person | **Smile = back** when undo gestures are enabled |
| Arterial pressure trace | Waveform (not blood pressure) | Experimental for our purpose | Unused; no medical framing |
| EDA trace | Slow, sparse trace | Late first sample | Unused in v1 |
| Micromotion | Glutes/knees | Odd metric set | Unused |
| Validation status | Readiness hints (no face, too dark, motion…) | Yes | Setup screen + live quality banner |
| Device readiness | ready/limited/blocked verdict | Requires auth | Setup check when live |
| Custom input / video file | Push frames or read a video file | Yes | Enables tests + judge demo without a webcam |
| Telemetry opt-out | `enableTelemetry: false` | Yes | **Off by default in Tideline** |

## Design consequences

- Breath is the only signal with enough bandwidth for **continuous** control. Blinks and smiles are **discrete** events. So the interaction model is: continuous breath for movement, discrete face events for commitment. That is also how assistive switch users already think (scan → select).
- Every derived action needs **hysteresis + confidence gating + debounce**. The engine must be a pure state machine, testable with synthetic streams.
- The app must degrade gracefully: when a signal is stale or unvalidated, drop the action rather than guess (the Round One winners were praised for exactly this).
- No diagnosis, no medical claim, no covert monitoring: a consent screen, visible camera indicator, on-device processing, session-only storage, telemetry off.
