# Concepts

Tideline is built around one idea: **breath is the only continuous human signal a laptop camera can read reliably, and continuous input is what reading needs.** Blinks and expressions are discrete, so they commit actions. Everything else is a display.

## The signals

| Signal | What it is | What Tideline does with it |
| --- | --- | --- |
| Breathing waveform | Chest and abdomen traces over time | Scroll velocity and direction |
| Breathing rate | Breaths per minute | Shown in the HUD; sets the calibration baseline |
| Blink | A detected eye closure | Select the focused target |
| Expression | Classified face state | Smile = back |
| Presence | Face landmarks / validation status | Look away = pause |
| Pulse, HRV | Camera-derived cardiac estimates | Context only - never a decision |

Pulse and HRV are deliberately not in the control path. They are slower, noisier, and making them decide anything would be less honest, not more magical.

## Frames and the bridge

The SmartSpectra SDK runs in a Node process (`apps/bridge`) and emits metric packets. The bridge decodes them into a single normalized object:

```ts
interface SignalFrame {
  t: number;                 // monotonic ms
  source: 'camera' | 'replay' | 'synthetic' | 'keyboard';
  breath: { chest, abdomen, rate, confidence };
  face:   { present, blink, talking, expression, confidence };
  cardio: { pulse, hrvRmssd, hrvStable };
  quality:{ level: 'good' | 'fair' | 'poor' | 'unknown', hint };
}
```

Every source - live camera, video file, replay - produces the same `SignalFrame`. The gesture engine never branches on the source; the UI labels it, which is why the demo exercises the real engine.

## The gesture engine

`packages/signal-engine` is a pure state machine with no DOM and no camera:

1. **Normalize** the raw chest trace. With calibration, against your recorded floor and ceiling; without it, against a running auto-range.
2. **Measure slope** over a short window. Rising = inhale, falling = exhale, flat = hold.
3. **Velocity** is proportional to depth on an exhale, zero on a hold, and a small deliberate rewind only at the end of a deep inhale. Exponential smoothing keeps it from twitching.
4. **Classify blinks** by duration: a normal closure is a click, two quick ones are back, a long one is pause. Singles wait out a short confirmation window so a double never fires two clicks.
5. **Latch smiles** with a refractory period so one smile is one undo.
6. **Gate everything on quality.** No face or poor light means no motion and no clicks - never a guess.

## The focus ladder

The ring is the only cursor. Targets are marked in the article, ordered top to bottom, and the engine picks the one nearest the reading band with hysteresis, so the ring does not flicker between two links while you drift. The ring shows exactly what a blink will open.

## The privacy model

- Camera frames are processed in memory by the SDK. Tideline never writes video, frames, landmarks or vitals anywhere.
- Only settings (text size, sensitivity, direction, reduced motion) are stored, in `localStorage`.
- SDK telemetry is disabled in code: `enableTelemetry: false`.
- There is no account, no server-side storage, and no third-party AI service in the loop.
- Ending a session drops all signal state.

Read more in [Privacy](#/privacy).
