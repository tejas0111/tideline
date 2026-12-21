# Self-critique: the five most likely reasons a judge scores Tideline low

Written before building; each has a fix baked into the design.

## 1. "It's just a demo; the SDK isn't really doing anything."

**Risk:** the sandbox has no camera and no API key, so the video may show replay data.

**Fix:** ship the real SmartSpectra adapter source (`apps/bridge/src/sources/smartspectra.ts`) with the exact documented APIs; make replay share the same `SignalFrame` contract; label all demo data; show the bridge log and SDK configuration in the video; document how a judge runs the live path in 3 commands with a camera + key. Never pretend replay is live.

## 2. "Breath scrolling is a gimmick; I could do that with a scrollbar."

**Risk:** the breath signal is treated as a binary push.

**Fix:** make the breath genuinely analog: velocity proportional to normalized exhale depth, direction from phase, dead zone, hysteresis, smoothing, per-user calibration. Show the velocity meter responding to depth in the demo. Also fuse blink and smile so the camera is load-bearing for the whole flow.

## 3. "Another blink-to-click accessibility app with no user research."

**Risk:** claims about disabled users without evidence.

**Fix:** no invented user counts or testimonials. Base the design on documented prior art (switch scanning, sip-and-puff, eye trackers) and cite it. State assumptions as assumptions. Build the keyboard fallback that real assistive users expect. Keep the WCAG checks visible.

## 4. "The UI is pretty but unusable hands-free."

**Risk:** focus targets too small, accidental clicks, no escape hatch.

**Fix:** minimum 44px targets, dwell + blink confirmation, double-blink back, look-away pause, always-visible pause, keyboard fallback, reduced motion, high contrast, 375px layouts, empty/loading/error states, and a fatigue break nudge.

## 5. "Privacy is a paragraph, not a practice."

**Risk:** camera app with vague data claims.

**Fix:** telemetry disabled in code (`enableTelemetry:false`), no video/signal persistence (settings only in localStorage), explicit consent screen, visible camera indicator, end-session clears state, and a privacy page with exact disclosure including SDK telemetry behavior if a user turns it on. Point to code, not promises.
