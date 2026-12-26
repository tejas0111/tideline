# SmartSpectra integration, in detail

The local bridge converts SmartSpectra metrics into the shared `SignalFrame` format.

Tested against the SmartSpectra **v3.5.0** documentation (`presagetech.com/docs/smartspectra-sdk`). The peer dependency is pinned to that major line.

## The three input paths

| Path | SDK API | When |
| --- | --- | --- |
| Native camera | `useCamera(CameraSelection.default, { width, height })` | `TIDE_SOURCE=camera` - the bridge owns the camera |
| Video file | `useFile(path, { interframeDelayMs: 33 })` | `TIDE_SOURCE=camera` with `SMARTSPECTRA_VIDEO` - useful for judges with a recording |
| Browser camera | `useCustomInput()` + `sendFrame(rgba, w, h, w*4, PixelFormat.kRGBA, tsUs)` | The web UI asks for camera permission and streams RGBA frames over localhost |

The browser path is what makes consent real: the camera is only requested after the reader agrees, and only after the bridge socket is open. If the bridge dies, the tracks are stopped.

## Requested metrics

```ts
requestedMetrics: [...breathingMetrics, ...cardioMetrics, ...faceMetrics]
```

- `breathingMetrics` - chest trace, abdomen trace, breathing rate. The traces drive scrolling.
- `cardioMetrics` - pulse rate, arterial pressure trace, HRV. Pulse is displayed; HRV is decoded but not shown in v1. None of it gates an action.
- `faceMetrics` - landmarks, blinking, talking, expressions. Blinking commits, expressions optionally undo, talking brakes, presence gates.

Telemetry is disabled explicitly:

```ts
enableTelemetry: false
```

## Event wiring

| Event | What we do |
| --- | --- |
| `metrics(buf, ts)` | `decodeMetrics()` from `@smartspectra/node-sdk/messages` (falls back to the root decoder with `setMetricsClass`) → `mapMetrics()` → `SignalFrame` → WebSocket |
| `validationStatus(code, ts, hint)` | `mapValidation()` → presence + quality + a plain-language hint |
| `processingStatus(status)` | forwarded to the UI as starting/running |
| `error(code, message, retryable)` | forwarded as an error status; the UI offers demo signals |

Frame timestamps are monotonic milliseconds from session start (`Date.now() - startedAt` in the bridge). The SDK's microsecond timestamps are not yet used for blink timing - a known limitation.

## Metric mapping

| Protobuf field | `SignalFrame` field | Used for |
| --- | --- | --- |
| `breathing.upperTrace[].value` | `breath.chest` | Primary scroll channel |
| `breathing.lowerTrace[].value` | `breath.abdomen` | Fallback when chest is absent |
| `breathing.rate[].value` | `breath.rate` | HUD |
| `cardio.pulseRate[].value` | `cardio.pulse` | HUD context only |
| `cardio.hrv[].rmssd / stable` | `cardio.hrvRmssd / hrvStable` | Decoded, not displayed |
| `face.blinking[].detected` | `face.blink` | Select (with dwell) |
| `face.talking[].detected` | `face.talking` | Brakes scrolling |
| `face.expression[].scores[]` | `face.expression` | Smile = undo (opt-in) |

The expression payload is `{ stable, timestamp, scores: [{ type, confidence }] }`. `type` is the numeric `ExpressionType` enum (`5 = HAPPY`, `6 = NEUTRAL`, …); the mapper takes the highest-confidence score, translates the enum to its documented name, and drops anything below 0.5 confidence.

## Quality gating

`validationStatus` codes become a presence flag and a quality level. No face or poor quality means **no motion and no clicks** - the engine never guesses. Hints such as "Too dark - add a little light" are shown in the reader.

## Real capture (verified 26 Dec 2026)

A 35 s clip of subject 1024 from the MCD-rPPG dataset (CC BY 4.0) was processed through `useFile()` on
this headless Linux VM (with `mesa-vulkan-drivers` for the face models): **863 frames over 28.7 s**,
face present 863/863, chest trace in 761 frames, 21 blink onsets, 13 smile onsets, median breathing
rate 19.8 /min, median pulse 58.2 bpm. The SDK reported "Ready" for the first 120 frames, then
"Frame rate is low - close other apps". The session is at `docs/demo/real-session.jsonl`; replay it
with `TIDE_REPLAY=docs/demo/real-session.jsonl pnpm --filter @tideline/bridge start` (the reader then
labels it **recorded session**, not demo signals).

## What was not verified here

Live webcam capture in real time has not been verified (the VM has no camera). What is verified: the metric mapping and validation mapping against the documented payload shapes (unit tests), the bridge's WebSocket contract end to end, origin rejection, and the whole browser flow with a fake camera device. To verify the live path:

```bash
pnpm add @smartspectra/node-sdk@^3.5.0 --filter @tideline/bridge
SMARTSPECTRA_API_KEY=... pnpm dev
```

Open the reader, consent, and choose **Use my camera**. The HUD source chip should read `live camera`; the Signal detail panel shows the raw decision chain.

### Capture from a recorded clip (no webcam needed)

The SDK's `useFile()` path plays a video through the same pipeline as a camera, which is useful on
headless machines and for reproducible captures. With a key and a consented clip:

```bash
SMARTSPECTRA_API_KEY=... SMARTSPECTRA_VIDEO=/path/clip.mp4 TIDE_SOURCE=camera \
  TIDE_RECORD=session.jsonl pnpm --filter @tideline/bridge start
```

On exit the bridge prints what it measured, so a run can be reported with numbers rather than
estimates:

```
[bridge] capture summary: {"frames":612,"seconds":20.4,"presentRatio":0.98,"blinks":7,"smiles":1,"breathRateMedian":14,"pulseMedian":68}
```

Replay that real session in the reader with no camera or key:

```bash
TIDE_SOURCE=replay TIDE_REPLAY=session.jsonl pnpm --filter @tideline/bridge start
```

If face metrics stay empty on a headless Linux machine while breathing works, the SDK's face
models may need a Vulkan device; installing `mesa-vulkan-drivers` provides software rendering.
(Reported by another team in this challenge; not verified here.)

## The assumed SDK surface, checked

The adapter is written against the documented API, so `pnpm --filter @tideline/bridge check:sdk` verifies every symbol it relies on (`SmartSpectraSDK`, the three metric bundles, `decodeMetrics`, `setMetricsClass`, `CameraSelection`, `useCamera`, `useFile`, `useCustomInput`, `sendFrame`) against the installed SDK's own type declarations. It is static by design - importing the SDK at runtime initializes native code - and it reports all 11 symbols present on 3.5.0.

## Privacy boundary

The SDK processes frames in memory on the device. Tideline does not save camera frames. Developers can opt into recording derived signals with `TIDE_RECORD`. The bridge binds to `127.0.0.1` and rejects non-local origins. Telemetry is off in code. See [Privacy](https://tejas0111.github.io/tideline/#/privacy).
