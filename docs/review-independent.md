# Independent review — Tideline

Reviewer: subagent, senior-review pass. Date: 2026-12-22, ~06:58 UTC.
Scope: README, `docs/design/spec.md`, `docs/scorecard.md`, `apps/web/src`, `apps/bridge/src`,
`packages/signal-engine/src`, tests.

**Snapshot caveat:** the working tree changed *while* this review ran (Signals panel +
`EngineDiagnostics` landed at 06:50, README/scorecard test counts were edited at ~06:57).
Line numbers below refer to the tree at ~06:58, HEAD `0476eb2` plus uncommitted changes.
Re-check them before acting.

**What I ran:**
- `pnpm -r typecheck` → passes.
- `pnpm -r test` → 27 tests pass (engine 18, bridge mapping 3 + server 1, web helpers 5).
- A scratch blink-sequence driver against the real engine (outside the repo) to reproduce the
  blink race. Output:
  `quick double → blink:double@550`;
  `slow second → blink:single@750, blink:single@1350`;
  `away then back → blink:single@2800` (a phantom click 2.5 s after the blink).
- The `@smartspectra/node-sdk` 3.5.0 package *is* present in this workspace (I loaded it through
  the bridge: `sdkAvailable: true`), so its shipped `.d.ts` files were used to check the adapter.

No code was modified. `/data/tmp/blink-race.ts` is the only scratch file I created.

---

## 1. Correctness bugs and races

### 1.1 Blink / double-blink classification

**C1. The single-blink timer fires in the middle of the second blink.**
`packages/signal-engine/src/engine.ts:223-234`.
`pendingSingleAt` is set at the end of blink 1. The check at line 231 runs on every frame,
including frames where `blinkActive` is true. If blink 2 is still closed 500 ms after blink 1
ended, a `single` is emitted mid-blink, `pendingSingleAt` is cleared, and the release of blink 2
sets a new pending single. Result: two singles, never a double. Reproduced above
(`slow second → single@750, single@1350`). The existing test
(`engine.test.ts:133-142`) only covers a fast second blink (~330 ms), which is why it passes.
**Fix:** only evaluate the single timeout when `!this.blinkActive`, and start the single timer
only after `doubleBlinkGapMs` has elapsed (or make `singleBlinkDelayMs >= doubleBlinkGapMs`).
Add a regression test with a 300–400 ms second blink.

**C2. A pending single survives look-away / poor quality and fires on return.**
`engine.ts:156-158` sets `blinkActive = false` when the face is lost but never clears
`pendingSingleAt`. On the first usable frame after return, line 231 sees a huge elapsed time
and emits `single` immediately (reproduced: `single@2800`). In the reader that can open a link
the moment the user comes back into frame. **Fix:** clear `pendingSingleAt` (and reset blink
state) whenever blink classification is gated off. Add a test that blinks, looks away for 2 s,
returns, and expects no event.

**C3. Double-blink window is measured end-to-end, not between closures.**
`engine.ts:223` compares `t - pendingSingleAt`, where both are *release* times. `docs/reference.md:20`
says "Two closures within 650 ms". With two 200 ms blinks and a 300 ms gap the release-to-release
span is 700 ms and the double fails. **Fix:** store the first blink's start (or end) and define
the window explicitly; align docs and tests with it.

**C4. Pause does not gate commits.**
`engine.ts:156-161` classifies blinks and smiles regardless of `this.paused`, and
`apps/web/src/components/Reader.tsx:211-234` handles the events regardless. The pause veil is a
fixed overlay (`styles.css:1516-1528`) but `el.click()` (`Reader.tsx:168-171`) bypasses it. A single
blink or a smile while paused still opens/navigates. The e2e test
(`apps/web/e2e/reading.spec.ts:49-54`) actually depends on this: it pauses and then presses Space
to commit. **Fix:** in the engine, discard blink/smile events while paused (or gate them in the
reader), make the veil inert for actions, and rewrite the e2e to commit before pausing.

**C5. A very long blink is silently dropped.**
`engine.ts:218` only classifies closures within `maxBlinkMs` (1500 ms). A 2 s eyes-closed blink
produces nothing at all, not even pause. Arguably intentional, but it should at least clamp to
`long`. **Fix:** treat any closure ≥ `longBlinkMs` as long before the max filter.

### 1.2 Live camera path (checked against the real SDK types)

**C6. Smile can never fire from real SmartSpectra data.**
`apps/bridge/src/mapping.ts:37-48` and `:65`. The real `IExpression` message is
`{ stable, timestamp, scores: IExpressionScore[] }`, where each score is
`{ type: ExpressionType, confidence }` (`@smartspectra/node-sdk` `js/messages/generated.d.ts`,
`IExpression` and `ExpressionType.HAPPY = 5`). `expressionLabel()` only looks for keys
`expression | label | value | name`, none of which exist, so it always returns `null`.
The unit test at `apps/bridge/test/mapping.test.ts:16` uses `{ expression: 'Happy' }`, a shape
the SDK never emits, so it gives false confidence. Consequence: the live "smile = back"
gesture is dead; the demo works only because `demo.ts:67` hand-writes `expression: 'smile'`.
**Fix:** take the max-confidence score, map the enum to a label (`HAPPY → 'happy'`), require
`stable` and a confidence threshold, and update the fixture to the real shape.

**C7. Wall-clock timestamps for signal time.**
`apps/bridge/src/sources/smartspectra.ts:105` uses `Date.now() - startedAt`, though the SDK
provides a microsecond timestamp in the callback (`_ts`, ignored). An NTP step can jump the
signal clock. **Fix:** use `performance.now()` in the bridge or the SDK timestamp, and convert
µs → ms.

**C8. Processing status is only half-mapped.**
`smartspectra.ts:96-98` treats `status === 3` as running and everything else as "starting".
`ProcessingStatus` has `kIdle = 1`, `kStopping = 4`, `kError = 5`. The bridge never tells the UI
that a file/video session ended or errored, so the reader keeps processing the last frame
(see C10). **Fix:** switch on all values and emit `stopped`/`error`; use the named constants
instead of `3`.

**C9. Camera starts at bridge boot, not at consent.**
`apps/bridge/src/server.ts:78-95` constructs the SDK and starts the camera when the bridge
process starts, with no client and no consent. `Consent.tsx:30-31` says "The camera starts only
when you say so"; `docs/privacy.md:7` and `docs/design/spec.md:29` say it is opt-in per session;
pressing **End** only returns the web app to consent, the camera keeps running. This is the most
serious privacy-claim mismatch in the repo. **Fix:** start the source lazily on a control
message/HTTP call from the web app after consent, and stop it on End/disconnect. If that is too
much for v1, change the copy to "the bridge owns the camera" and remove "per session".

**C10. The last frame is replayed forever when the stream stalls.**
`Reader.tsx:263` pushes `latestRef.current` on every rAF with a fresh `t`, whatever its age.
`useSignalStream` never reports "last frame at". If the WS drops (or the video file ends), the
engine keeps consuming a stale frame: presence stays as it was, a stale `blink: true` stays
latched, the HUD clock keeps counting. `docs/design/architecture.md:102` claims stale signals
produce no action, but there is no staleness check anywhere. **Fix:** record `lastFrameAt`; if
`now - lastFrameAt > 500 ms`, feed an `emptyFrame` with `present:false`, `quality:'unknown'`,
and show a "reconnecting" state.

**C11. Bridge accepts any origin and listens on all interfaces.**
`server.ts:97` calls `server.listen(port)` with no host → `0.0.0.0`/`::` (verified: the health
endpoint was reachable on 127.0.0.1; Node binds every interface by default). `wss.on('connection')`
(`server.ts:54`) never checks `Origin`. `SECURITY.md:18` says "The bridge binds to localhost by
default" — false. Any host on the LAN, and any web page the user visits (WebSockets are not
subject to CORS), can connect to `ws://localhost:8787/signals` and read breath, blink, pulse and
HRV frames while the bridge runs. **Fix:** `server.listen(port, '127.0.0.1')`, verify the
`Origin` header on upgrade, and add a per-session token (query param) that the web app must
present.

**C12. Live/demo mislabel after fallback.**
`server.ts:54-64` sends `hello` once, at connect. `startDemo()` (`:66-76`) changes
`currentSource` but broadcasts nothing. `useSignalStream.ts:31` sets `live: true` on open and only
`:36` corrects it on `hello`. If camera startup fails after a client is connected (the catch at
`server.ts:91-93`), the client keeps `live: true` and `Reader.tsx:332` labels replay frames
"live camera" in the HUD. That directly violates ADR 0002's "replay can never masquerade as
live". **Fix:** derive the label from `frame.source` for every frame (or re-send `hello`/`status`
whenever the source changes). Also surface *why* camera mode fell back (no key / no SDK / no
camera) instead of silently starting demo.

**C13. WebSocket URL is wrong for HTTPS and remote hosting.**
`apps/web/src/lib/useSignalStream.ts:29-30` builds `ws://${window.location.hostname}:8787/signals`.
On the deployed HTTPS site this is mixed content (blocked), and `hostname` is the sandbox host,
not the user's laptop where the bridge runs. The only configuration where it works is local
`http://localhost:5173`. **Fix:** default to `ws://127.0.0.1:8787`, allow an override
(query param / localStorage / env), pick `wss:` when the page is HTTPS, and show the resolved
URL in the error state.

### 1.3 Reader rAF loop, line-lock, focus ladder

**C14. Line height is measured once per article, not per text size.**
`Reader.tsx:243-250`, deps `[articleId]`. Changing text size in Settings changes the rendered
line height, but `line.current.step` keeps the old value, so "line-locked" steps no longer land
on lines. The same effect also resets `scrollTop` to 0 whenever it runs. **Fix:** depend on
`settings.textScale`; only reset scroll on an article change.

**C15. Changing sensitivity/invert rebuilds the engine and resets the session.**
`Reader.tsx:124-130` creates a new `TideEngine` and resets `startRef` on every slider tick. That
wipes `pausedManual`, `pausedByAway`, `breakSuggested`, pending blink state, and the session
clock (the HUD "Session" timer jumps back to 0:00 while you drag the slider). **Fix:** add
`engine.setOptions()` or recreate while copying state; keep the session start time independent.

**C16. Auto-range is cumulative, not rolling.**
`engine.ts:95-98`: `autoMin/autoMax` only ever widen. One deep inhale (or one bad first frame)
permanently compresses the normalized range, and sensitivity degrades for the rest of the
session. `docs/concepts.md:39` calls it a "rolling auto-range". **Fix:** keep a time window
(e.g., 30 s) of raw values and use its min/max, or decay toward the current value.

**C17. Back does not restore your place.**
`Reader.tsx:144-156` resets `scrollTop` to 0 on `goBack` (and C14's effect does it again). The
spec's "aha" (`docs/design/spec.md:21`) and the submission both claim a smile "returns them
exactly where they left". It returns to the top of the previous article. **Fix:** push
`{articleId, scrollTop}` on forward navigation and restore it after the article renders.

**C18. Arrow-key velocity can stick.**
`Reader.tsx:346-387` clears `keyVelocity` only on `keyup`. If the window loses focus while the key is held, `keyup` never arrives and the page keeps scrolling. **Fix:** also reset on
`window.blur` and `visibilitychange`.

**C19. `clamp(target, 0, max)` when `max < 0`.**
`Reader.tsx:284` (with the clamp at `reading.ts:1`). For a short article `scrollHeight < clientHeight`
→ `max` is negative → `clamp` returns the negative `hi` → `L.target` goes negative and the loop
oscillates against the browser's 0 clamp. **Fix:** `const max = Math.max(0, el.scrollHeight - el.clientHeight)`.
Also reset `L.phase` when the target pins at a boundary, otherwise there is up to a full line of
dead travel after a long rewind at the top.

**C20. FPS is wrong for the first second.**
`Reader.tsx:292-297`: `fpsAt` starts at 0, so the first computation divides by the entire page
uptime and shows e.g. 120 fps. The Signals panel then reports that as "Render fps". **Fix:**
initialise `fpsAt` on the first frame, and label it "display fps", not signal fps.

**C21. Focus ladder is nearest-to-band, not reading order; ring isn't cleared when paused/lost.**
`packages/signal-engine/src/focus.ts:24-31` chooses the target whose centre is nearest the band
centre. With hysteresis 70 px, a later link can win over an earlier one that is still in the
band, contradicting "next link in reading order" (`README.md:29`, `articles.tsx:127`). Also
`Reader.tsx:300-317` never consults `out.paused`, `out.facePresent` or quality, so the ring stays
on a link when the face is gone; `docs/tutorial.md:37` says the ring disappears. **Fix:** prefer
the earliest overlapping target unless the current one is still inside; clear `is-focused` on
pause/no-face/poor-quality.

**C22. The arming dot is not a dwell indicator.**
`styles.css:1291-1306` animates a 6 px dot once when `.is-focused` is added. It does not show the
450 ms arming window, yet `docs/scorecard.md` calls it a "visible dwell dot". **Fix:** animate
the dot/ring over the arming duration, or drop the claim.

### 1.4 Calibration

**C23. Calibration collects values the engine never uses.**
`Calibration.tsx:76-84` computes `blinkMs` and `neutral`, shows "Blink 240 ms" to the user, and
`TideEngine` never reads either field (`types.ts:9-11`, engine only uses floor/ceil/completedAt).
The 6 s blink step and 2.8 s smile step are therefore 8.8 s of dead time. **Fix:** feed `blinkMs`
into `longBlinkMs` (e.g., `max(800, 3 * blinkMs)`) and `neutral` into a hold dead zone, or drop
those steps.

**C24. Blinks are counted across all calibration steps.**
`Calibration.tsx:42-46` accumulates blinks from the settle/inhale/exhale steps. By the time the
"Blink twice" step starts, it can complete instantly (or auto-advance on unrelated blinks).
**Fix:** reset counters when a step starts.

**C25. Live calibration succeeds with no signal.**
If the bridge is down, `latest.current` stays null but the step timers still run; after ~19 s the
summary says "Your tide is set" with auto-ranging. No error is shown. **Fix:** require a minimum
number of frames / a present face in live mode, otherwise offer demo or show the connection
error.

**C26. "Recalibrate" reloads the app back to consent.**
`Calibration.tsx:157` calls `window.location.reload()`; the hash is `#/read`, so `ReadFlow`
remounts at the consent stage. **Fix:** call `onBack()` or a dedicated reset callback.

### 1.5 Bridge and build details

**C27. Playwright is hard-wired to `/usr/bin/chromium`.**
`apps/web/playwright.config.ts:3` always sets `executablePath`, but CI installs Playwright's own
Chromium (`ci.yml:38`), which lives in `~/.cache/ms-playwright`. The e2e job fails on GitHub
Actions unless `CHROMIUM_PATH` is set. **Fix:** only set `launchOptions.executablePath` when
`process.env.CHROMIUM_PATH` is defined.

**C28. Demo broadcast runs with zero clients.**
`server.ts:66-76` starts a 30 Hz interval even when nobody is connected. Minor, but it is a live
process in every `pnpm dev`. **Fix:** start on first connection, stop on last close.

**C29. Validation presence semantics.**
`mapping.ts:108-114` sets `present: code !== 1`. "Multiple faces" (2), "too dark" (5), etc. count as
present. The engine gates poor quality separately, so actions are still blocked, but the
look-away pause never engages for those conditions, and the `present` field is misleading.
**Fix:** `present` only for codes that mean a single usable face; treat the rest as not present
and let the hint explain.

---

## 2. Claims the code does not support

| Claim (source) | What the code does | Fix |
| --- | --- | --- |
| "Pulse and HRV are shown for context only" (`README.md:34`, `:87`; `docs/submission-draft.md:52`; `docs/concepts.md:14`; `Landing.tsx:9`; `SignalsPanel.tsx:31`) | HRV is never rendered. `Hud.tsx:42-46` shows breath rate and pulse only. No web component reads `hrvRmssd` (grep: only prose hits). | Render HRV + stable flag in the HUD/Signals panel, or delete every HRV claim. |
| "The camera starts only when you say so" / "opt-in per session" (`Consent.tsx:30-31`, `docs/privacy.md:7`, `docs/design/spec.md:29`, `README.md:111`) | The bridge starts the camera at process boot (`server.ts:78-95`); the web consent only chooses whether to *listen*. End doesn't stop it. | Wire consent to bridge start/stop (see C9) or change the copy. |
| "Nothing is stored or sent" / "What is shared: Nothing" (`Consent.tsx:34`, `docs/privacy.md:17,23`) | Frames are sent over the WebSocket from the bridge to the page (`server.ts:38-41`), and the bridge is reachable from the LAN/all origins (C11). Nothing is persisted, which is true. | Say "nothing is stored; derived signals stay on this machine", and fix C11. |
| "The ring shows exactly what a blink will open" / "always" (`docs/submission-draft.md:25`, `docs/concepts.md:48`, `docs/scorecard.md:10`) | The 450 ms arming window can reject the blink (`Reader.tsx:164-167`), the ring can be null, and double-blink is racy (C1). | Qualify: "the ring shows the target; a blink commits after a 450 ms arming window". |
| "Next link in reading order" (`README.md:29`, `articles.tsx:127`) | Nearest to band centre with hysteresis (`focus.ts:24-31`). | Change copy, or prefer document order. |
| "The browser never knows which source it is" (`docs/concepts.md:33`) | `SignalFrame.source` exists, the UI renders a source chip, and `useSignalStream` branches on mode. | "The engine never branches on source." |
| "Rolling auto-range" (`docs/concepts.md:39`) | Cumulative min/max (`engine.ts:95-98`). | Implement a window (C16). |
| "Breathing rate sets the calibration baseline" (`docs/concepts.md:10`) | Calibration uses only chest min/max (`Calibration.tsx:39-40,76-83`). | Drop the claim. |
| "The ring disappears" on bad signal (`docs/tutorial.md:37`) | Focus is independent of presence/quality (`Reader.tsx:300-317`). | Fix code (C21) or copy. |
| "Choose Start calibration" (`docs/tutorial.md:13`) | Calibration starts automatically after consent; there is no such button. | Fix the tutorial. |
| "Reduced motion" as a delivered feature (`docs/submission-draft.md:57`, `docs/scorecard.md:10`, `docs/DESIGN.md:47`) | The setting only disables ribbon transitions (`styles.css:1963-1965`); the rAF scroll easing and line-lock smoothing keep running. The CSS media query doesn't touch JS motion. | Branch in the loop: snap `L.current = L.target`, cap velocity, disable the dot animation. |
| "44px+ targets" (`docs/submission-draft.md:57`) | `.icon-button` is 36 px (`styles.css:253`), `.btn.tiny` 30 px (`:211`), inline article links are text-sized. | Raise to 44 px or drop the claim. |
| "SignalFrame JSON @ 20 Hz" (`docs/design/architecture.md:10`) | 30 Hz (`useSignalStream.ts:57`, `server.ts:70`); README says 30 Hz. | Fix to 30 Hz. |
| "WebSocket drops → in-browser replay fallback" (`docs/design/architecture.md:113`) | The hook retries every 3 s (`useSignalStream.ts:44-46`) and keeps the last frame. No fallback. | Implement or correct. |
| `packages/protocol` "types and JSON schema" (`docs/design/architecture.md:96`) | Only TS types; no schema file. | Drop "JSON schema" or add one. |
| "High-contrast mode" and "dwell ring fills linearly" (`docs/DESIGN.md:9,46`) | No high-contrast mode; no dwell ring. | Implement or remove from DESIGN. |
| "Source chip and quality indicator at all times" (`docs/privacy.md:9`) | Only inside the reader; consent/calibration have neither. | Say "in the reader". |
| "No dead debug code" (`docs/scorecard.md:12`) | `debug-focus.mjs`, `debug-focus2.mjs`, `debug-scroll.mjs`, `qa-live.mjs`, `shots.mjs`; unused `articleById`, `velocityToPixels`, `MAX_PX_PER_SECOND`, `emptyFrame`, `demoDurationMs`; unused calibration fields. | Delete or move scripts out of the submission tree; remove dead exports. |
| "Replay is a first-class signal source" (`docs/adr/0002`) | The "replay" is procedurally generated (`generateDemoSession`, sine/asymmetric breath), not a recorded replay; it is labelled `source: 'replay'` while the protocol's `'synthetic'` value is unused. | Call it synthetic, or implement a real recorded replay (see §5). |
| "A fresh clone … tested (25/25)" (`docs/scorecard.md:14`) | 27 tests now (README updated at 06:57; the scorecard row was not). | Update the count and re-run. |

Also: the bridge comment `smartspectra.ts:5-8` says CI never installs the SDK, but it is resolved in
`pnpm-lock.yaml` (importer `apps/bridge`) and was loadable in this workspace. Not harmful, but it
is another inaccurate claim.

---

## 3. AI-generated slop / dead weight

- **Docs-to-code ratio.** ~30 docs files (research, red-team, self-critique, scorecard, progress,
  design, ADRs, video script) for ~4k lines of app code. The judge-facing signal is buried.
  `docs/design/red-team.md` is 141 lines of first-person judge role-play ("I have seen six breath
  games and four blink toys today"); it is not linked from the README and reads as an LLM writing
  a review of its own project. Cut it or move it to an internal notes folder.
- **Repeated thesis.** The same "breath is the only continuous signal / switch is binary / eye
  tracking is expensive" paragraph appears in `README.md`, `docs/design/spec.md`,
  `docs/concepts.md`, `articles.tsx`, and `docs/submission-draft.md`. One canonical version,
  links elsewhere.
- **Self-assigned scores.** `docs/scorecard.md` gives itself 9/9.5 in four categories while the
  repo has no linter, dead debug scripts, a dead smile path, and 36 px controls. "Deliberately
  harsh" is not what that table is.
- **Meta-log docs.** `docs/PROGRESS.md` still opens with "Current iteration: 2" and then lists
  Iteration 4 and 3 below it. Agent process logs are not a submission artifact.
- **Hardcoded preview vitals.** `ReaderPreview.tsx:64-66` prints literal `13/min` and `68 bpm`
  instead of deriving them from the frames it is already running. Even labelled demo, it is
  decorative fake data.
- **Fabricated confidence.** `mapping.ts:71,73` sets `confidence: 0.9` from nothing. The SDK has
  real `stable`/`confidence` fields; use them or leave them null.
- **Terminology drift.** `demo` vs `replay` vs `synthetic`; `Mode = 'demo' | 'live'` vs
  `SignalSource = 'camera' | 'replay' | 'synthetic' | 'keyboard'`; "Signals" panel vs "Signal
  detail"; `TideEngine` in a package called `signal-engine`.
- **Duplicate controls.** `Reader.tsx:403-425` and `Hud.tsx:60-71` both render Pause, Settings and
  End; only the header has `aria-pressed`.
- **Dead code:** `Reader.tsx:4` (`articleById`), `:12` (`velocityToPixels`), `:21`
  (`MAX_PX_PER_SECOND`); `protocol/src/index.ts:75` (`emptyFrame`); `demo.ts:81`
  (`demoDurationMs`); `engine.ts:257` (`frame` parameter unused); `Calibration.neutral/blinkMs`;
  `SignalSource` `'synthetic' | 'keyboard'` never produced.
- **Magic numbers instead of SDK constants:** `smartspectra.ts:84` `logLevel: 2`,
  `:97` `status === 3`. The SDK exports `SmartSpectraLogLevel` and `ProcessingStatus`.
- **Scripts with absolute machine paths:** `qa-live.mjs:18` writes to `/var/tmp/tideline/shots`;
  every debug script hardcodes `/usr/bin/chromium`. Not portable, and they are committed.

---

## 4. Missing accessibility basics

1. **Global Space handler hijacks activation of every button/link.**
   `Reader.tsx:346-363`: `isTyping()` only excludes inputs/textareas/contentEditable. Tabbing to
   Pause/Settings/End and pressing Space runs `activateFocused()` and `preventDefault()`, so the
   button never activates. Fix: bail out when the target is (or is inside) `button, a, select,
   [role="button"]`, or only handle keys when the reader scroller/body is focused.
2. **Escape ends the session even when a modal is open.** `Reader.tsx:373-375` is global; the
   Settings/Signals/Add-text sheets have no Escape handler. In AddTextSheet, Escape is ignored
   entirely because the textarea counts as "typing". Fix: close the topmost dialog on Escape,
   end the session only when none is open.
3. **Dialogs are not dialogs in practice.** `SettingsSheet.tsx:11-18`, `AddTextSheet.tsx:19-26`,
   `SignalsPanel.tsx:16-23` set `role="dialog" aria-modal="true"` but do not trap focus, do not
   move focus in (except AddTextSheet's textarea), and do not restore focus on close. Tab walks
   into the page behind the backdrop. Fix: focus the first control on open, trap Tab, restore the
   trigger on close, close on Escape.
4. **Calibration live region spams.** `Calibration.tsx:110` puts `aria-live="polite"` on a stage
   whose breath percentage and step count re-render every 100 ms. Screen readers get a stream of
   announcements. Fix: remove the live region or announce only step changes.
5. **Focus ring has no non-visual equivalent.** `Reader.tsx:312-316` toggles a CSS class only.
   A screen-reader user has no idea which link is armed. Fix: set `aria-current` on the focused
   target and announce it in a polite live region.
6. **No main landmark / role in the reader.** `Reader.tsx:436` is a `div` with `tabIndex` and
   `aria-label`. Wrap the reading surface in `<main>` and give the scrollable region
   `role="region"` (or keep the label on a landmark).
7. **Progress bar is invisible to assistive tech.** `Hud.tsx:33-35` is `aria-hidden`. Add
   `role="progressbar"` with `aria-valuenow` (or announce reading progress periodically).
8. **Pause overlay is not modal.** `styles.css:1516-1528` covers the screen visually, but focus
   can move behind it and commits still fire behind it (C4). Make it `inert`/`aria-hidden` for
   the background, or a real dialog.
9. **Targets and type are too small.** 36 px icon buttons, 30 px tiny buttons, 10 px uppercase
   labels. For a motor-impaired audience this is backwards.
10. **Video captions/transcript.** `Landing.tsx:131-134` has no `<track>` and no transcript link.
    If captions are burned into the MP4, still offer a transcript.

---

## 5. Three changes that would most raise "use of underlying technology" without a camera

1. **Test the adapter against real SDK messages, not hand-written shapes.**
   The SDK is in this workspace and exports `Metrics` + `decodeMetrics` from
   `@smartspectra/node-sdk/messages`. Build `Metrics` objects with pbjs (`expression.scores`
   with `ExpressionType.HAPPY`, `blinking.detected/stable`, breathing `Measurement.value`,
   `hrv.rmssd/stable`), encode them to Buffer, and run the *same* `decodeMetrics` → `mapMetrics`
   → WebSocket → `TideEngine` path. Assert the resulting events (`smile`, `single`, gate
   transitions). This would have caught C6, needs no camera or key, and is a much stronger
   proof of integration than a mapping test with invented objects. Add a contract test that
   mocks the SDK class and asserts `requestedMetrics` = all three bundles,
   `enableTelemetry: false`, `useCamera/useFile`, and `stopAsync` + `destroy`.
2. **Make replay real: record and replay SDK output instead of generating it.**
   Add a tiny recorder in the bridge (`--record signals.jsonl`) that writes every decoded
   `SignalFrame` (and the raw validation codes), and a `replay` source that streams a JSONL file
   verbatim over the same WS contract. Then rename `generateDemoSession` to what it is
   (`synthetic`) and keep it as the fallback. A judge can produce a real capture with a camera
   and key, commit it, and anyone can replay authentic SDK noise, drift and dropouts. It also
   makes ADR 0002 true instead of aspirational.
3. **Expose the full signal provenance in the Signals panel.**
   Show raw `chest`, `abdomen`, `breathing rate`, `pulse`, `hrvRmssd` + `stable`, blink
   `detected/stable`, each expression score, and the validation code next to the mapped
   `SignalFrame` and the engine decision (`slope`, `target`, `gate`). Add a 10-second ring
   buffer with pause/step and "copy last N frames". This makes every requested metric visible
   and load-bearing, fixes the HRV overclaim in the most direct way, and gives a judge something
   to inspect when there is no live camera.

Honourable mention: a calibration proof test with two synthetic breathers of different
amplitude asserting they normalize to the same scroll speed. It makes the calibration claim
legible in one test.

---

## Appendix: test and documentation drift (as of this snapshot)

- README says 27 tests (updated during review); `docs/scorecard.md:14` still says 25/25;
  `docs/PROGRESS.md:42` says 25/25; `docs/PROGRESS.md:34` says 18 engine tests (correct now);
  `docs/submission-draft.md:39` was updated to 18 during review.
- `docs/PROGRESS.md` heading says iteration 2 while sections 3 and 4 exist below.
- `pnpm -r lint` is `echo 'no lint configured'` in every package (`apps/web/package.json:12`),
  so CI's lint step is a no-op and "strict TypeScript" is the only static check.
- The web build is deployed from `apps/web/dist` (gitignored); the checked-in screenshots and
  video artifacts are stale relative to the working tree.
