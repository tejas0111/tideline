# SmartSpectra integration, in detail

This is the page a sponsor engineer should read first. It describes exactly what the bridge asks the SDK for, how every value is used, and what could not be verified in this build environment.

Tested against the SmartSpectra **v3.5.0** documentation (`presagetech.com/docs/smartspectra-sdk`). The peer dependency is pinned to that major line.

## The three input paths

| Path | SDK API | When |
| --- | --- | --- |
| Native camera | `useCamera(CameraSelection.default, { width, height })` | `TIDE_SOURCE=camera` - the bridge owns the camera |
| Video file | `useFile(path, { interframeDelayMs: 33 })` | `SMARTSPECTRA_VIDEO` - useful for judges with a recording |
| Browser camera | `useCustomInput()` + `sendFrame(rgba, w, h, w*4, PixelFormat.kRGBA, tsUs)` | The web UI asks for camera permission and streams RGBA frames over localhost |

The browser path is what makes consent real: the camera is only requested after the reader agrees, and only after the bridge socket is open. If the bridge dies, the tracks are stopped.

## Requested metrics

```ts
requestedMetrics: [...breathingMetrics, ...cardioMetrics, ...faceMetrics]
```

- `breathingMetrics` - chest trace, abdomen trace, breathing rate. The traces drive scrolling.
- `cardioMetrics` - pulse rate, arterial pressure trace, HRV. Pulse is displayed; HRV is decoded but not shown in v1. None of it gates an action.
- `faceMetrics` - landmarks, blinking, talking, expressions. Blinking commits, expressions undo, talking brakes, presence gates.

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

| Protobuf field | `SignalSample` field | Used for |
| --- | --- | --- |
| `breathing.upperTrace[].value` | `breath.chest` | Primary scroll channel |
| `breathing.lowerTrace[].value` | `breath.abdomen` | Fallback when chest is absent |
| `breathing.rate[].value` | `breath.rate` | HUD; calibration baseline |
| `cardio.pulseRate[].value` | `cardio.pulse` | HUD context only |
| `cardio.hrv[].rmssd / stable` | `cardio.hrvRmssd / hrvStable` | Decoded, not displayed |
| `face.blinking[].detected` | `face.blink` | Select (with dwell) |
| `face.talking[].detected` | `face.talking` | Brakes scrolling |
| `face.expression[].scores[]` | `face.expression` | Smile = undo |

The expression payload is `{ stable, timestamp, scores: [{ type, confidence }] }`. `type` is the numeric `ExpressionType` enum (`5 = HAPPY`, `6 = NEUTRAL`, …); the mapper takes the highest-confidence score, translates the enum to its documented name, and drops anything below 0.5 confidence.

## Quality gating

`validationStatus` codes become a presence flag and a quality level. No face or poor quality means **no motion and no clicks** - the engine never guesses. Hints such as "Too dark - add a little light" are shown in the reader.

## What was not verified here

This development sandbox has no camera and no Presage API key, so the live pipeline has never run here. What is verified: the metric mapping and validation mapping against the documented payload shapes (unit tests), the bridge's WebSocket contract end to end, origin rejection, and the whole browser flow with a fake camera device. To verify the live path:

```bash
pnpm add @smartspectra/node-sdk --filter @tideline/bridge
SMARTSPECTRA_API_KEY=... pnpm dev
```

Open the reader, consent, and choose **Use my camera**. The HUD source chip should read `live camera`; the Signal detail panel shows the raw decision chain.

## The assumed SDK surface, checked

The adapter is written against the documented API, so `pnpm --filter @tideline/bridge check:sdk` verifies every symbol it relies on (`SmartSpectraSDK`, the three metric bundles, `decodeMetrics`, `setMetricsClass`, `CameraSelection`, `useCamera`, `useFile`, `useCustomInput`, `sendFrame`) against the installed SDK's own type declarations. It is static by design - importing the SDK at runtime initializes native code - and it reports all 11 symbols present on 3.5.0.

## Privacy boundary

The SDK processes frames in memory on the device. Tideline stores no frames, landmarks, traces or vitals. The bridge binds to `127.0.0.1` and rejects non-local origins. Telemetry is off in code. See [Privacy](#/privacy).
