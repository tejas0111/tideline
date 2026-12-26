# Reference

## App routes

| Route | Page |
| --- | --- |
| `#/` | Landing page with the live preview |
| `#/read` | Consent → calibration → reader |
| `#/docs/<slug>` | Documentation |
| `#/privacy` | Privacy and data handling |

## Gestures

| Gesture | Action | Notes |
| --- | --- | --- |
| Exhale | Scroll forward | Speed follows exhale depth |
| Inhale | Brake; rewind at the end of a deep inhale | Rewind strength is configurable |
| Hold | Stop | Velocity decays smoothly |
| Single blink | Activate the focused target | Fires after a 700 ms confirmation window |
| Double blink | Back (opt-in) | Two closures within 650 ms, only while settled |
| Long blink | Pause / resume | Closure longer than 800 ms |
| Smile | Back (opt-in) | 2 s refractory, only while settled |
| Look away | Pause | Resumes 500 ms after you return |

**Settings → Undo gestures** is off by default. Blink thresholds adapt during calibration.

The focus ring fills with breath-aware dwell: it fills only while the target is stable, the page is settled (not scrolling) and your breath is not inhaling; it drains on an inhale or while the page moves. The HUD shows `ring NN%` until it says `ring armed`. A blink commits only when it is armed; there is a 900 ms cooldown after a commit. Face-driven single/double blinks are ignored while paused (a long blink still resumes); keyboard shortcuts always work.

## `TideEngine` options

| Option | Default | Meaning |
| --- | --- | --- |
| `sensitivity` | `1` | Multiplier for breath velocity |
| `invert` | `false` | Inhale scrolls forward |
| `rewind` | `0.35` | Max reverse speed on a deep inhale |
| `singleBlinkDelayMs` | `700` | Confirmation window before a click |
| `doubleBlinkGapMs` | `650` | Max gap between two blinks |
| `longBlinkMs` | `800` | Closure length that counts as long |
| `minBlinkMs` / `maxBlinkMs` | `60` / `1500` | Accepted closure range |
| `smileRefractoryMs` | `2000` | Minimum time between smiles |
| `pauseAfterAwayMs` | `800` | Look-away before pausing |
| `resumeAfterPresentMs` | `500` | Presence before resuming |
| `breakAfterMs` | `1200000` | Break nudge (20 min) |

## Engine events

`blink` (`single` | `double` | `long`), `smile`, `pause` (`lookAway` | `manual` | `quality`), `resume`, `break`.

## Browser camera protocol

When the browser owns the camera it sends JSON control messages and binary frames over the same `/signals` socket:

```ts
{ type: 'camera-start', width, height, fps }  // ask the bridge to start custom input
{ type: 'camera-stop' }                       // release it
```

Binary frames use a 16-byte little-endian header followed by raw RGBA:

```
uint32 width | uint32 height | float64 timestampMs | width*height*4 bytes RGBA
```

The bridge validates the header and calls `sendFrame(buf, w, h, w * 4, PixelFormat.kRGBA, tsUs)`. Raw RGBA avoids a codec on both ends. The browser camera path is tested with Chromium's fake media device.

## Bridge environment

| Variable | Default | Meaning |
| --- | --- | --- |
| `PORT` | `8787` | HTTP + WebSocket port |
| `TIDE_SOURCE` | `auto` | `auto`, `camera` or `demo` |
| `SMARTSPECTRA_API_KEY` | - | Presage API key for live signals |
| `SMARTSPECTRA_VIDEO` | - | With `TIDE_SOURCE=camera`, read a video file instead of a camera |
| `TIDE_RECORD` | - | Append every outgoing `SignalFrame` to this JSONL file |
| `TIDE_REPLAY` | - | Stream a recorded JSONL session instead of the synthetic demo |

Endpoints: `GET /health`, `WS /signals`. Messages are `hello`, `status` or `frame`.

## Signal detail panel

The **Signals** button in the reader opens a live table of the decision chain: source, render fps, normalized breath level, phase, slope, smoothed scroll target, blink state and last blink duration, smile hold, quality/hint, and the current **gate**. The gate is one of `ok`, `no-face`, `poor-quality`, `paused` or `talking` - exactly why an action was or was not allowed. Use only synthetic data when sharing diagnostic JSON. Pulse and HRV are context only and never gate anything.

## Keyboard controls

Arrow down/up scroll, Space opens, B or S goes back, F goes forward, P toggles pause, D toggles signal detail and Esc opens the recap from the reading surface.

## Calibration model

```ts
interface Calibration {
  breathFloor: number;  // raw trace at full exhale
  breathCeil: number;   // raw trace at full inhale
  neutral: number;      // resting point
  blinkMs: number;      // your typical blink
  completedAt: number | null; // null = auto-range
}
```

Calibration lives in memory for the session only; it is never persisted.
