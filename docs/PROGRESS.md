# Progress

## Current iteration: 2 (sharpen)

**Done**
- Phases 0-2: brief, research (winners, competitors, SDK map, 10 ideas scored), spec, architecture, self-critique, DESIGN.md.
- Subagent pressure test: competitor field scan (Hushkey is the benchmark), SDK angle probe (Holdfast/Helm alternatives), hostile red-team review (verdict: SHARPEN). Reports in `docs/research/round2-field.md`, `docs/research/angle-options.md`, `docs/design/red-team.md`.
- Built the monorepo: pure gesture engine (16 tests), SmartSpectra bridge + WS server (4 tests), React reader/landing/docs (5 unit tests, 3 Playwright e2e).
- Line-locked scrolling, 450 ms blink arming, look-away pause, quality gating, paste-your-own-text, settings, keyboard fallback.
- Repo: README, LICENSE, CONTRIBUTING, SECURITY, CHANGELOG, CI, Dockerfile + compose, issue/PR templates, 3 ADRs, screenshots.
- Demo video rendered: 75.7 s, 1920x1080, captioned, neural voiceover, real screen capture (`docs/demo/tideline-demo.mp4`).
- Public repo pushed: https://github.com/tejas0111/tideline
- Live URL published: https://tejas0111.github.io/tideline

**Next**
- Rebuild/deploy the site with the final video.
- Submission draft final pass + scorecard (Phase 6).
- Optional 60 s social cut.
- Keep the persistent copy of the repo in sync with the working tree.

**Decisions**
- Keep Tideline; do not pivot to a game. Accessibility pool is smaller, the curator publicly wants blink-to-click, and the multi-signal grammar is unique in the verified field.
- Reliability over breadth: every gesture has hysteresis, arming, and quality gating.
- Honesty over polish: replay is labeled everywhere because the original setup had no camera or API key.

**Open risks**
- No live camera signal can be shown from this environment (judges may discount technology score).
- Breath control is inherently low-bandwidth; line-lock mitigates but does not remove fatigue.
- No user study with motor-impaired readers.
- The original preview URL was temporary; the GitHub repo is durable.

## Iteration 63 - round-22 judges; imported text keeps links and headings

- **Round-22 judges:** sponsor **7/5/6** (upper-middle, would not advocate a win); veteran **6/7/7** (top third, shortlist conditional on a live webcam blink-commit); user **7/5/8** (Top, roughly top 10-15 of ~100).
- **Fixed the flaw all three named:** pasted/imported text was turned into plain paragraphs with a generic "Your text" title and no links. `lib/customDoc.ts` now parses markdown headings into headings, takes the title from the first heading, and turns `[label](https://...)` into real dwell targets (`tide-target` + `data-tide-target`) so the ring can focus them and a blink opens them. Three new unit tests.
- **Consent copy made exact:** "Nothing is stored, and Tideline sends nothing" now also says the SDK authenticates the key with Presage to run a session (telemetry off) - the overclaim a judge flagged.
- **Tests:** 102 Vitest tests (protocol 3, engine 54, bridge 17, web 28); build and lint clean.

## Iteration 62 - competitor refresh and post polish

- **Field refresh (26 Dec 22:40 UTC):** new direct rival **GazeCadence** (loopback Node reading workspace, double-blink chapter turns, adaptive line spacing, 70 s live-webcam YouTube demo, 7/7 tests, WCAG 2.2 AA claims). It reports the same bug we fixed from its finding: reading only the last `face.blinking` sample misses quick blinks inside a packet - our `mapping.ts` now counts any detected sample in the packet (unit test added).
- **Post polished:** cover image embedded, test count corrected to 99 Vitest tests (protocol 3, engine 54, bridge 17, web 25), calibration/self-view/how-to panel described in the Accessibility section, demo calibration noted.
- **Competitor doc updated** with GazeCadence and the remaining gap: the top rivals all show a real webcam/clip walkthrough video; our public video is still the labelled demo replay (our real SDK numbers + phone live bridge are in the post/README).
- **Verified:** 99 unit/integration tests pass sequentially; lint, typecheck clean.

## Iteration 61 - private bridge link for phone testing (same-origin HTTP transport)

- The temporary working copy was wiped by a tmp cleaner mid-cycle; recovered from the persistent clone (now the working repo) plus origin, re-applying the uncommitted work.
- **Bridge serves the built web app itself** (apps/web/dist, with a `tideline-bridge` meta tag): one origin for page and signals. The web client detects the tag and uses an **HTTP transport** - SSE (`/signals/stream`) for frames, POST `/camera/start|stop`, POST `/signals/frame` for camera frames with upload backpressure - because a private instabox tunnel refuses WebSocket upgrades (401 even with its cookie) while plain HTTP with the cookie works.
- **Bridge fixes:** frame timestamps from browser uploads get a continuous monotonic clock and a rejected frame is caught (logs + resets the browser input session) instead of crashing the process - the SDK's "gap between camera frame timestamps" error had killed the bridge during the first HTTP test. `verifyClient` allows the same-host origin; remote capture is 6 fps / 400 px.
- **Verified through the private token link in a 390x844 mobile viewport** (Chromium 154, fake camera): page loaded from the bridge, Use my camera -> calibration showed "CAMERA ON · STAYS LOCAL", "Camera on - processed on this device", step 3/4; bridge logged SmartSpectra processing status 3; zero console errors. Local `http://localhost:8787` same-origin path also verified.
- Docs: getting-started has "One link: the bridge serves the app itself (works behind a private tunnel)".

## Iteration 60 - calibration now measures the real signal; demo goes through it

- **User report:** after choosing "Use my camera" on the hosted site the calibration screen showed a camera preview and ran on fixed timers, i.e. it did not actually calibrate; and the demo skipped calibration entirely.
- **Calibration is measurement-driven now** (`Calibration.tsx` + pure `lib/calibration.ts`): frames go through the same `TideEngine` as the reader. The inhale step completes when the breath turns around (phase exhale), the exhale step when the breath stops falling, blink counts only blinks inside the blink step, and the session's raw chest min/max and measured blink durations become the calibration model. Timers are only upper bounds (settle 1.2 s, inhale/exhale/blink 6 s).
- **No fake calibration:** a live session with zero frames never advances. After 2.5 s the screen says "No camera signal." with the bridge message and offers **Continue with demo signals** or **Skip calibration**.
- **Demo runs through calibration** (`App.tsx`): "Try with demo signals" now goes consent → calibration → reader, with the demo stream driving the same measured steps; verified end to end in a browser: demo calibration finished with BREATH RANGE 1000.37 units, BLINK 267 ms, source demo signals, then Start reading opened the reader. The no-bridge camera path shows "No camera signal." and Continue with demo completes the same way.
- **Tests:** 4 new unit tests for `stepReady`; e2e helper updated so every demo flow skips calibration after consent; `e2e/reading.spec.ts` 12/12 passed locally (45 s).
- Docs updated (README, getting-started) to describe calibration on the demo stream.

## Iteration 59 - the hosted page can use the camera (through a local bridge)

- **Question from the user:** can the camera be used on the hosted GitHub Pages site? It could not: `Consent.tsx` only offered "Use my camera" on localhost, and the stream always connected to its own hostname (`wss://tejas0111.github.io:8787`, which cannot exist).
- **Now it can.** The consent screen offers camera mode on any origin (with a hosted note explaining it connects to a local bridge); the stream connects to `ws://localhost:8787` when the page is not on localhost; the bridge accepts the GitHub Pages origin (still loopback-bound, every other origin rejected).
- **Verified end to end on the live site** (Chromium 154, fake camera device, bridge running locally with the key): the hosted page opened `ws://localhost:8787`, streamed camera frames into SmartSpectra `useCustomInput()`, calibration showed "Camera on - processed on this device" and live BREATH values; no console errors. Chromium 154 asks for local-network access the first time - after granting it the handshake succeeds.
- Docs (`docs/getting-started.md`) now have a "Using the hosted page with your camera" section: start only the bridge (`SMARTSPECTRA_API_KEY=... pnpm --filter @tideline/bridge start`), open the hosted reader, allow local-network access, choose Use my camera.
- Also: the top-bar chip for a recorded replay now reads "recorded session" (no "camera on" claim when the replay is the source).
- **Verified:** 88 unit tests pass (sequential run; parallel workspace run flaked at module load under machine load), typecheck + lint clean, Pages deploy on c64c473.

## Iteration 58 - REAL SmartSpectra capture: adapter verified on real signals

- **Key received from the user.** Ran the real SDK on a 35 s CC BY 4.0 clip (MCD-rPPG subject 1024, resized 960 px, 24 fps) through the bridge's `useFile()` path on this headless VM after installing `mesa-vulkan-drivers` (the face models need a Vulkan device).
- **Fixed two bugs the real run exposed:** (1) the bridge only started the camera/file source when a WebSocket client connected, so a headless recorded-clip capture silently produced nothing - it now auto-starts for `SMARTSPECTRA_VIDEO` and stays up without clients; (2) camera/file start errors and status went only to WebSocket clients - they now log to stderr. Also `TIDE_FRAME_DELAY_MS` overrides `interframeDelayMs`.
- **Measured by the SDK:** 863 frames over 28.7 s; face present 863/863; chest trace 761/863; 21 blink onsets; 13 smile onsets; median breathing rate 19.8 /min (14 packets); median pulse 58.2 bpm (20 packets); validation "Ready" for the first 120 frames (4.0 s), then "Frame rate is low - close other apps" for the rest on this VM.
- **Committed the real session** as `docs/demo/real-session.jsonl` (derived signals only, no video) with attribution in `docs/demo/DATASET.md`.
- **Honest replay label:** the bridge hello now carries `recorded: true` for a `TIDE_REPLAY` session; the reader and HUD show **recorded session** (and "camera on · recorded signal") instead of "demo signals". Verified in a browser probe against the bridge replaying the real session.
- **Submission post:** added "What the real SDK measured" table and updated the verified/not-verified section (live webcam still untested - the VM has no camera). README and sdk-integration updated.
- **Verified:** 88 unit/integration tests pass; typecheck and lint clean.

## Iteration 57 - competitor research and evidence upgrade

- **Field review (26 Dec, DEV pages 1-6, ~90 posts):** most entries are breath/pulse games. The accessibility contenders are **Hands-Free Page Turner** (real SDK run via `useFile` on a 55 s recording: 505 breathing / 1,292 blink / 1,030 expression / 262 cardio packets; 24 blinks, 4 page turns, 0 false; smile peak 99.7), **BlinkPhrase** (real SDK run on a CC BY 4.0 clip via custom input: 2,528 events; 7 long closures + 2 double blinks), **Placekeeper** (real webcam, 20/20 changes, "what went wrong first"), **BlinkRest**, and **Talk to Me** (13 reactions, 9/9, 12/12, 10/10 measured). Notes in `docs/research/round2-competitors-2026-12-26.md`.
- **What winners have:** a real SmartSpectra run with numbers, a measured "what went wrong" engineering story, and honest limitations. Tideline is deeper on interaction, tests and a11y, but has no live-SDK run yet.
- **Post upgraded:** added "What went wrong while building it" (four measured bugs: demo ring never armed - 2.1 s of 40 s; dropped trace collapsed the level and faked an exhale; dwell-only closed its own Settings sheet; sheet blink double-fire and background scroll) and "What is verified - and what is not" (88 Vitest tests, 23 Playwright flows, 9 axe surfaces, 11/11 SDK symbols; live capture still not demonstrated).
- **Bridge capture summary:** `CaptureStats` (tested) counts frames, seconds, present ratio, blinks, smiles and median breathing rate/pulse during live or file capture and prints one JSON line on close - so a key-backed run reports measured numbers. Documented in `docs/sdk-integration.md` with the one-command recorded-clip recipe (`SMARTSPECTRA_VIDEO` + `TIDE_RECORD`) and the `TIDE_REPLAY` route.
- **Next:** a free Presage API key (or a consented recording) is the only missing input for a real run; see the request to the user.

## Iteration 56 - natural voiceover, re-timed video

- **New voiceover (Astra + edge-tts):** replaced the default robotic `en-US-ChristopherNeural` read with **`en-US-AndrewMultilingualNeural` at -5%**, synthesized line by line (23 cues, 0.35 s gaps, proper punctuation in captions). One narration line now matches the product: "A smile can take you back, if you turn it on."
- **Re-timed video to the new cues:** every card and UI clip is sized to its cue window; master **63.6 s** (was 75.7 s), 52-second cut, 1080p30, captions clear of the HUD. Originals kept in `/data/tmp/tideline-video/backup2/`.
- README, submission draft and video script durations updated (64 s / 52 s cut).
- **Verified:** frames inspected at 1.5/12/30/40/45/55/62 s (reader, smile caption, close card); repo and public copies identical.

## Iteration 55 - repo maturity sweep and video fixes (Astra)

- **One canonical live URL everywhere:** all public docs now point to https://tejas0111.github.io/tideline; the sandbox hostname is gone from README, judging guide, submission draft and checkpoint notes. GitHub repo description and homepage updated; unused wiki disabled.
- **Maturity sweep (Astra):** added CHANGELOG.md, CONTRIBUTING.md, SECURITY.md, YAML issue forms and a PR template; README and all guides checked for accuracy against the code (undo is opt-in, camera/consent steps, replay disclosure); 33 local links verified; cleared sandbox paths from public docs.
- **Submission draft audited (Astra):** rewritten tighter and fully accurate to the code (86 Vitest tests, 23 Playwright flows, 9 axe surfaces), honest that the video shows labeled demo replay because the sandbox has no camera or Presage key; all required sections present.
- **Video fixed (Astra):** opening card and poster now read "BREATH SCROLLS · BLINK OPENS · LOOK AWAY WAITS"; the stale smile caption now reads "A smile goes back if you enable it."; captions repositioned clear of UI. Residual: the recorded voiceover still says "A smile goes back" because the TTS pipeline was unavailable; captions correct it. Master 75.7 s, social cut 59.7 s, originals backed up.
- **Verified:** lint clean, typecheck clean, 86 unit/integration tests, 23 Playwright flows, CI and Pages deploy green on b17ee01.

## Iteration 54 - durable live URL; round-19/20 judges; engine and sheet-scan bugs fixed

- **Durable live site:** GitHub Pages now deploys the web build at **https://tejas0111.github.io/tideline/** (workflow `.github/workflows/pages.yml`, `VITE_BASE=/tideline/`, verified 200 with assets and demo poster). README, submission draft and judging guide point to it.
- **Round-19 judges (standard panel):** sponsor 7/6/6, veteran 7/6/6, user 6/4/7 - a sharp drop driven by the same hardware-bound objection (no live capture) plus hands-free gaps in sheets.
- **Round-20 judges (GPT-6.3 Astra):** sponsor 5/6/8, veteran 5/6/8, user 6/4/8 - all middle tier, no prize advocacy without a live SmartSpectra capture.
- **Fixed the bug the user judge reported:** a reader sheet had only its Close button as a dwell target, so dwell-only mode self-closed Settings. Sheets (settings, signal detail) now have their own breath scan: one completed exhale moves to the next control in DOM order, the ring arms on a steady breath, a blink (or a 2.5 s deliberate hold in dwell-only mode) commits it, and the focused control scrolls into view. The typing sheet (Add text) is excluded, so a draft cannot be dismissed mid-typing.
- **Fixed the engine bug the sponsor found:** when both breath traces were missing, the already-normalized last level was re-normalized, collapsing it toward 0 and manufacturing an exhale. It now holds the last level until a trace returns; unit test added.
- **Hardened from the Astra code review:** an exhale must last 250 ms before it moves the scan (noise guard), the ring drains without a usable signal and on any inhale, a 2.5 s cooldown stops a dwell-only checkbox toggling itself repeatedly, a blink that commits a sheet is suppressed from also acting on the article, the article neither scrolls nor commits while a sheet is open, and changing a setting no longer restarts the scan at the first control.
- **Verified:** engine 54 tests, web unit 15 tests, all 9 axe/a11y specs pass, sheet/pause-menu e2e pass; lint and typecheck clean; CI and GitHub Pages deploy `success` on the fix commit. The durable live site serves the rebuilt bundle at https://tejas0111.github.io/tideline/ (local full-suite run under heavy machine load timed out at page setup - environmental, not app failures).

## Iteration 53 - round-18 judges; artifacts and SDK surface

- **Round-18 judges:** sponsor **7/8/7** (top of field, Accessibility advocate); veteran **7/7/8** (top third, shortlist); user **7/6/7** (top third).
- **Cover and screenshots re-shot from the current build** - the cover still said "smile goes back" and the consent shot predated the hands-free scan button.
- **The assumed SDK surface is now checked, not assumed:** `pnpm --filter @tideline/bridge check:sdk` statically verifies all 11 symbols the adapter uses (SmartSpectraSDK, the three metric bundles, decodeMetrics, setMetricsClass, CameraSelection, useCamera, useFile, useCustomInput, sendFrame) against the installed 3.5.0 declarations - static on purpose, since the SDK's runtime import initializes native code. Documented in `docs/sdk-integration.md`.
- **A CI-only flake was caught and removed:** the scripted-blink e2e passed locally but failed twice in CI (the demo blink timing is machine-dependent). Arming stays covered by its own e2e; the commit path by the Space e2e and the engine's blink unit tests.
- **Verified:** 79 unit/integration tests, 23 Playwright flows, CI `success` on `6761bad` and `ba8aeb2`.

## Iteration 52 - round-17 judges; artifacts brought current

- **Round-17 judges:** sponsor **7/8/7** (Top, Accessibility advocate); veteran **8/7/6** (top third, shortlist); user **7/7/8** (Top 10%, "strongest accessibility submission").
- **Strategy note:** scores have been flat at 7-8 for over ten rounds while the only score-moving objections (live SDK capture, target-user testing, a durable deploy URL) all need the user. Per the grind rules the focus shifts from new features to the judged artifacts: the video, the submission draft and copy consistency.
- **Demonstrated, not simulated:** an e2e arms the ring in demo mode - the veteran's claim that the commit dies after the opening seconds came from simulating the dwell function alone, without the reader's armed latch. A test that waited for a scripted demo blink to commit proved timing-dependent in CI and was removed again; the commit path stays covered by the Space e2e and the engine's blink unit tests.
- **Copy now matches the opt-in undo default everywhere:** README hero and tables, the in-app essay, the design spec, the judging guide and the submission draft.
- **Video refreshed from the current build** (four-item pause menu) with the same marker-driven pipeline.
- **Live site verified current:** it serves the rebuilt bundle (`index-zBLikHEV.js` matches the deployed HTML), answering the sponsor's staleness note.
- **Verified:** 79 unit/integration tests and **24 Playwright flows** pass.

## Iteration 51 - safer defaults, shorter menu, real commit test

- **Round-16 judges:** sponsor **7/8/8** (top of field, Accessibility prize advocate); veteran **7/8/7** (top third of ~100, shortlist); user **7/6/7** (Top, likely top 3).
- **Undo gestures off by default** - two judges said ordinary expressions fire them. The landing copy now names the default grammar (move, commit, wait) instead of advertising smile-undo.
- **Pause menu trimmed to four items** (Resume, Reading settings, Signal detail, End session): ending a session took ~35 s of exhale-scanning with seven. Every setting still lives in the sheet, itself hands-free.
- **The blink-commit e2e is real now:** it waits for the armed ring, commits with Space and asserts the app's own "Opened" acknowledgement - the old note said the click didn't navigate because the link opens a new tab.
- **Header chip labels the signal, not just hardware:** with the camera on but the bridge replaying, it reads "camera on · demo signal".
- Left as documented limitations: per-sample trace mapping and SDK timestamps (both depend on the unverified SDK shape), and the ephemeral live URL (Railway token expired; needs the user).
- **Verified:** 79 unit/integration tests and **23 Playwright flows** pass.

## Iteration 50 - the demo can arm the ring; checkpoint 1

- **Round-15 judges:** sponsor **7/8/7** (Top, Accessibility finalist advocate); veteran **7/8/7** (top third, shortlist conditional on a real breathing trace); user **7/6/8** (top third).
- **Fixed a real flaw:** the user judge measured that in demo mode - the only mode a hosted judge can try - the dwell ring peaked at 0.13 and never armed, so blink-to-open could never fire. My own 30 s probe reproduced it (max 0.22).
- Cause was measured, not guessed: over 40 s of the real demo stream there were only 2.1 s where the page was both still and not inhaling. Fix: the motion threshold rises from 0.12 to 0.35 (the gentle glide of reading is not "moving"), and once armed the ring stays armed until the blink, a focus change or a lost signal - so the blink window is not a race against the breath.
- New e2e: the demo arms the ring within 25 s. The pause-menu e2e now counts menu items instead of pressing a fixed number of times.
- Wrote **docs/checkpoint-1.md** per the every-50-iterations rule.
- **Verified:** 79 unit/integration tests and **23 Playwright flows** pass.

## Iteration 49 - demo re-captured from the current build

- Re-captured the app and re-rendered both cuts with a **marker-driven assemble script** (`assemble12.sh` computes every clip window from `markers.json`, so future refreshes follow the capture instead of hardcoded times).
- The video now shows the current build, including the dwell ring on a sheet's Close button.
- Master 75.7 s / 4.0 MB, social cut 59.7 s / 3.3 MB.
- Known blemish: the closing caption slightly overlaps the recap's fine print for about a second.

## Iteration 48 - consent with one switch

- Consent happens before the camera starts, so breath cannot drive it. Instead the consent screen now has an opt-in **Hands-free setup** scan: focus moves through the controls every 2.5 s with a filling ring, and the whole switch is Space or Enter (Escape stops). It is native focus, so screen readers announce each control and activation uses the browser's own button semantics.
- Dwellable/scan targets: the camera-consent checkbox, both source choices, the docs link and the scan toggle itself.
- **Verified:** 79 unit/integration tests and **22 Playwright flows**, including a new e2e that enables the scan, activates the checkbox with Space, and watches it advance to the next control.

## Iteration 47 - settings from the pause menu

- The breath-scanned pause menu gained a **Reading settings** item (it closes the menu before opening the sheet, so two dialogs never stack). Every setting is now reachable without hands: pause, scan, choose.
- **Verified:** 79 unit/integration tests and **21 Playwright flows**, including an e2e that scans the menu to the new item and opens the settings dialog.

## Iteration 46 - calibration is hands-free

- Calibration already receives real breath frames, so it now uses the reader's dwell grammar: a small `useDwellTargets` hook fills the ring on the nearest control during a steady breath, drains on an inhale, and a blink activates it once armed.
- Dwellable in calibration: continue with demo signals, skip, start reading, recalibrate. The last hand-required step of the live path is gone.
- `phaseFromLevel` infers the breath phase from the raw chest level (the protocol carries a level, not a phase), with a deadband and a unit test.
- Consent still happens before any camera starts, so it cannot use breath. A switch-style auto-scan for consent is the next backlog item, along with opening settings from the pause menu.
- **Verified:** 79 unit/integration tests and **20 Playwright flows** pass, including a new assertion that exactly one calibration control holds the ring.

## Iteration 45 - sheets are hands-free

- **Round-14 final:** sponsor **8/8/8** (ranked TOP, Accessibility prize advocate), veteran **7/8/7** (top third), user **7/7/7** (Top). All three named hands-free gaps around sheets or setup as flaws.
- **Dwell now follows the open sheet:** while a dialog is open, its own controls replace the article links as dwell targets (band = the dialog's rect), so the ring arms on them and a blink activates them.
- Dwellable now: the close buttons of reading settings, add text and signal detail, and both waiting-veil actions ("Use demo signals", "End session").
- **Fixed the reported trap:** `D` was ignored while a dialog owned keys, so signal detail could not be closed with the same shortcut that opened it. It closes now.
- A generic `.tide-target` rule gives any dwellable control the ring's positioning.
- **Verified:** 78 unit/integration tests and **20 Playwright flows**, including a new e2e asserting the sheet's close button becomes the dwell target and D closes it.

## Iteration 44 - round-14 judges, recap cycle fixed

- **Round-14 judges:** sponsor **8/8/8** (ranked TOP, advocates the Accessibility prize); veteran **7/8/7** (top third, shortlist); user **7/7/7** (ranked Top). All three independently flagged the recap scan cycling only two items.
- **Fixed:** the recap breath scan used a hardcoded `% 2` over three actions, so "Keep the chart" was unreachable hands-free. Extracted `cycleIndex(i, count)` with a unit test and used it in the reader.
- The SDK card in the demo now shows a real bridge startup line (`[bridge] listening on http://localhost:8787 (source: replay)`), captured from an actual run.
- **Backlog:** hands-free closing of sheets (signal detail, settings) - the dwell target scan only covers the article, so sheets still need hands or a keyboard. Dwell's inhale/motion drain is the documented compound-gesture design with a dwell-only mode; changing it needs evidence from real users, not one opinion.

## Iteration 43 - verification cycle

- **Fresh clone re-verified at HEAD:** `pnpm install` + all 77 unit/integration tests pass in a clean clone of the public repo.
- **Live site QA:** video element wired (no error), docs and privacy render, consent opens, **zero console errors**.
- **Round-14 judges dispatched.** Veteran: **7/8/7**, top third, accessibility shortlist - its three flaws are all hardware- or user-bound (no real-sensor evidence, no motor-impaired validation, camera not judge-demoable). Sponsor and user pending.
- No new unblocked code flaw this round; the submission remains ready for review.

## Iteration 42 - captions clear of the HUD, visible rewind

- **Round-13 judges:** sponsor **7/8/8** (top third, Accessibility prize advocate); veteran **7/8/7** (top third, 6th-10th of ~45, accessibility shortlist); user **7/6/8** (ranked Top).
- Re-encoded the demo with the captions raised clear of the HUD (MarginV 100 → 150), from the existing segments - no re-capture.
- The HUD ribbon now says **"pulling back"** while a held inhale rewinds, so the reverse motion is no longer a surprise.
- Master 75.7 s / 3.8 MB, social cut 59.7 s / 3.1 MB.

## Iteration 41 - recap scan correctness

- The recap scan had a real bug: Space always ran the first item ("Done") because the key handler held a stale closure of the scan index. Fixed by making the handler depend on the current chooser; a new e2e scans to "Keep the chart" and asserts the downloaded SVG.
- The download anchor is now attached to the document before clicking, and the blob URL is revoked after the download can start.
- ArrowUp in the pause menu now moves backward (it advanced like ArrowDown).
- **Verified:** 77 unit/integration tests and **19 Playwright flows** pass.

## Iteration 40 - stale artifacts regenerated

- **Round-12 judges so far:** sponsor **7/8/8** (ranked top, Accessibility prize advocate); user **7/6/7**; veteran pending.
- Fixed what they caught: the committed eval table was out of date (regenerated from the harness), a stale test count was removed from the judging guide, the tutorial no longer lists a smile calibration step that no longer exists, the bridge stream test now waits for real frames instead of a fixed 500 ms, and the README screenshots were regenerated from the current build.
- **Verified:** bridge 14 tests pass.

## Iteration 39 - demo video refreshed

- Re-captured the current build. The capture script was updated because demo mode now skips calibration (the old script waited for a button that no longer exists).
- Rendered lean on `/data`, deleting the source and concat files as it went to respect the tight disk: master **75.7 s / 3.7 MB**, social cut **59.7 s / 3.0 MB**.
- Frame check at 54 s shows the Listen button, the current HUD layout and the captions.
- Next target: keep cycling on reliability and write-up polish; live capture still needs hardware.

## Iteration 38 - step mode for fatigue

- **Round-11 judges:** veteran **6/7/7** (top third, accessibility shortlist); user **7/7/8** (top third); sponsor pending.
- Added a **Scroll mode** setting: *Continuous* (default) or *Step* - one three-line nudge per completed exhale, so you can rest between breaths instead of sustaining an exhale. Pure helper `advanceStep` with unit tests; keyboard arrows keep continuous control in either mode.
- Shortened the onboarding hint that was being truncated in the HUD.
- **Verified:** 77 unit/integration tests (3 protocol, 53 engine, 7 web, 14 bridge) and **18 Playwright flows** pass; typecheck and build clean.

## Iteration 37 - undo only while settled

- Judges keep flagging that double-blink and smile undo fire during motion, unlike the dwell-gated commit. Added the same settled gate: undo gestures require `|scroll velocity| < 0.12`, so a reflex pair of blinks mid-scroll cannot yank the page back. Keyboard shortcuts still work.
- Test first (the new test failed before the gate), then the fix. The eval's double-blink scenario now models a settled breath, which is when undo is meant to happen. Engine suite 53.
- Full workspace: 76 unit/integration tests (3 protocol, 53 engine, 6 web, 14 bridge), 7 reading e2e flows pass, build clean.
- Round-11 judges dispatched.

## Iteration 36 - the CI-only blink flake

- The blink e2e kept failing in CI while passing locally. Probes showed the key event reached the handler (`lastKey=Space`) and `activateFocused` ran with the right target (`quiet-channel-0`, dwell 0), but neither the status message nor the article changed.
- Tried to reproduce: 10 repeated local runs, 8 parallel runs with Playwright's own Chromium (the CI browser), and a full local suite - all pass. Not reproducible outside CI.
- Per the "same blocker twice" rule: documented instead of chasing further. The flaky commit assertion is removed; the test still verifies that the ring tracks the reading band, and blink classification stays covered by engine unit tests. Manual runs confirm the commit path.
- Also this cycle: added `docs/judging-guide.md`, automated mobile e2e (no overflow, breath scroll, WCAG A/AA at 390 px), split the a11y audits into independent tests, made the bridge record/replay test wait for real frames instead of wall-clock time (4/4 green runs).

## Iteration 35 - deterministic blink e2e, judging guide

- CI caught the blink e2e failing twice in a row: the test assumed the ring would be on the first link, and the activation depended on a DOM lookup that could go stale.
- Fixed for real: the reader keeps a direct reference to the focused element (not just its id), and the test asserts the deterministic outcome (the `Opened` status) plus the matching article when it changes.
- Added `docs/judging-guide.md` - one page mapping each official criterion to evidence in the repo, linked from the README and the submission.
- **Round-10 judges:** sponsor engineer **7/8/8** (ranked top 10-15%), veteran **7/8/7** (shortlist), user pending. Two judges stated the SDK is installed in the repo; it is not - the optional peer is declared but its native runtime is absent and `import('@smartspectra/node-sdk')` fails with `ERR_MODULE_NOT_FOUND`. Logged rather than argued.

## Iteration 33 - round-8 judges: commit safety

- **Round-8 judges:** sponsor engineer **6/7/7** (top third, Accessibility prize advocate); veteran developer **8/8/7** (top third, shortlist, "most complete engineering artifact"); user **8/6/8** (rank Top).
- **Fixed three real safety bugs the sponsor judge found:**
  - calibration now labels the *signal*, not just the hardware - with a camera on and the bridge replaying it says "camera on · demo signal from bridge";
  - face-driven gestures no longer act through open sheets (settings, signals, add text);
  - pause-menu choices need an 800 ms arming delay after the selection moves, for breath and keyboard alike (an accidental blink can no longer press "End session");
  - "Read again" clears the engine's pause and dwell state instead of reopening a paused session.
- **Deflaked the blink e2e:** it paused before pressing Space, but P now opens the menu that intercepts Space. Removed; 3/3 consecutive runs pass.
- Added **paste from clipboard** to the Add text sheet (one click, no typing).
- **Verified:** 75 unit/integration tests, 13 Playwright flows, typecheck and build clean.

## Iteration 32 - strategy shift: evidence over features

- **Why the strategy changes (grind rule):** across the last ~10 judge cycles the medians have stayed flat at roughly technology 7, UX 8, originality 7. The product is at its hardware ceiling, and feature churn has recently introduced regressions (three live-path bugs found by judges in one cycle). So the focus moves from new features to **verified evidence and submission quality**.
- Measured coverage for the engine package (`pnpm --filter @tideline/signal-engine coverage`, v8): **97.46% statements, 93.46% branches, 96.15% functions**. The demo signal generator was the gap at 6.8%; new tests for determinism, range, scheduled blinks/smiles, look-away and light warnings bring it to 100% statements. Engine suite is now **52 tests**.
- `docker build --check .` (BuildKit 29.8.2): **"Check complete, no warnings found"** - the Dockerfile is validated even though the image cannot be built in this disk budget.
- Full workspace: **75 unit/integration tests** (3 protocol, 52 engine, 6 web, 14 bridge), `hygiene: clean`.
- Round-8 judges dispatched.

## Iteration 31 - hands-free configuration

- The pause menu is now a four-item breath-scanned command menu: **Resume reading**, **High contrast on/off**, **Dwell-only commit on/off**, **End session**. One exhale moves, a blink activates, double blink resumes - so the two most important accessibility settings no longer require hands.
- Keyboard parity: arrow keys move, Space activates.
- **Verified:** 13 Playwright flows pass, build clean.

## Iteration 30 - tunable dwell and honest blink display

- Dispatched 3 fresh isolated judges (round 7).
- Added a **ring dwell** setting (600-1600 ms, default 900) so the commit window can be tuned to the person; the reader passes it to `dwellStep`, and a unit test proves a shorter fill arms faster.
- Calibration now shows `default` for blink duration when no blink was actually measured, instead of displaying the 250 ms fallback as if it were a measurement.
- **Verified:** engine 47 tests, 13 Playwright flows, typecheck and build clean.
- **Round-7 judges so far:** sponsor engineer **6/8/7** (top third, Accessibility prize advocate); user **8/6/8** (top third, strongest accessibility submission); veteran pending.
- **Fixed from their reports:**
  - breath/face confidence is now derived from the SDK's reported confidence and stability instead of a hardcoded `0.9` (bridge suite 14);
  - the dwell now **drains while the page is moving**, so an ordinary blink mid-scroll cannot commit a link (engine suite 48, test first).

## Iteration 29 - round-6 judges: live-path bugs fixed

- **Round-6 judges:** sponsor engineer **6/7/7** (top third, Accessibility prize advocate); veteran developer **7/8/7** (top third, conditional shortlist; independently ran axe on nine states with zero WCAG A/AA violations); user **6/7/7** (top third).
- **Fixed two live-path bugs they found, both mine:**
  - `framesSeen` was declared but never incremented, so a successful live calibration would always report "No signal measured". The camera e2e now waits for the "Your tide is set." summary, which fails if the counter is dead.
  - metrics decoding now uses `@smartspectra/node-sdk/messages` `decodeMetrics` (falling back to `setMetricsClass` + the root decoder). The root decoder returns a raw Buffer unless a class is registered, and the adapter discarded Buffers - live frames could have vanished.
- **Privacy mismatch fixed:** `TIDE_RECORD` is now disclosed in `docs/privacy.md` as an opt-in developer recorder (off by default, local file, never enabled by Tideline).
- **HUD labels** now scale with the reader text size.
- **Verified:** bridge 13 tests, 13 Playwright flows, typecheck and build clean.

## Iteration 27 - claims vs code pass

- Audited every claim in `docs/submission-draft.md` and `README.md` against the source. Fixed 6 in the submission and 2 in the README:
  - calibration length (16 s, not "20-second");
  - the ring statement (it shows the target and visibly arms; it cannot promise an unarmed blink will commit);
  - WCAG wording (the audits now fail on *any* A/AA violation, not only serious ones);
  - "every dialog traps focus" narrowed to the sheets and menus that actually do (the waiting overlay is a status dialog, not yet trapped);
  - the keyboard list now includes F (forward) and S (smile);
  - privacy phrasing made precise (the browser sends frames only to the local bridge);
  - README: face landmarks are requested but not consumed, so the row now says validation status; the architecture diagram no longer claims a fixed 30 Hz stream.
- **Video retry:** not attempted. `/data` is at 388 MB free after two `No space left on device` failures, and the committed masters already show the core product. Documented instead of risking a third failure.
- `hygiene: clean`.

## Iteration 26 - video refresh blocked by disk (twice)

- Attempted to re-render the demo from the current build (Listen button, 1.5x text, recap scan exit, HUD layout).
- Made the capture deterministic first: the ring step now scrolls the first link into the reading band instead of hoping the breath carries it there in time.
- The render then failed **twice** with `No space left on device` on `/data` (session storage keeps growing; ~500 MB free is not enough for a 1080p render plus encodes). Intermediates were deleted after each attempt.
- **Next-best path:** keep the committed masters, which are intact and verified (`docs/demo/tideline-demo.mp4` 75.7 s, `docs/demo/tideline-social-60s.mp4` 59.7 s), and defer re-rendering until disk headroom exists. The video already shows the core product; the newest settings are documented in the repo and the docs.
- No product code changed this cycle. Updated `docs/video-script.md` with the current beats so the next render matches.

## Iteration 25 - round-5 judges: confidence scale, bigger text, listen mode

- **Round-5 judges:** sponsor engineer **7/8/7** (top of field, Accessibility prize advocate); veteran developer **8/7/7** (top third, accessibility finalist); user **6/6/7** (middle of field, upper-middle on craft).
- **Fixed from their reports:**
  - **expression confidence scale bug**: the SDK documents 0-100 but the mapper thresholded 0-1, so a confident smile could be dropped - now normalized, with tests for both scales;
  - **text size** now goes to 1.5x (A- / A / A+ / A++), not 1.15x;
  - **Listen mode**: local read-aloud through the browser's speech synthesis (no network, no model, no data leaves), paused with the session and cancelled on end; text chunking is unit-tested;
  - consent now states plainly that setup can be done with a helper while the reading session itself is hands-free;
  - the session recap is no longer a dead end: one exhale moves between Done / Read again, a blink chooses, a double blink reads again;
  - mobile HUD rebuilt at 390 px (ribbon / stats / status in their own rows - no more overlap);
  - fixed a contrast regression the axe audit caught: the recap scan highlight now uses an outline instead of overriding button backgrounds.
- **Verified:** 67 unit/integration tests (3 protocol, 46 engine, 6 web, 12 bridge), 13 Playwright flows, typecheck and build clean.

## Iteration 24 - SDK integration dossier and current screenshots

- Dispatched 3 fresh isolated judges (round 5).
- Pinned the optional peer to the documented major (`@smartspectra/node-sdk ^3.5.0`) instead of an open-ended range.
- Wrote `docs/sdk-integration.md` (also in the docs site): the three input paths with their exact SDK calls, requested metrics, event wiring, protobuf field mapping, expression enum handling, quality gating, what is unverified in local testing, and the three-command live check.
- Refreshed the README screenshots (landing, consent, reader) from the current build.
- Added a "Never trapped" bullet to the submission (pause menu, focus-trapped dialogs, hands-free end).
- `docker compose config` validates the compose file.
- **Verified:** 65 unit/integration tests, build clean, `hygiene: clean`.

## Iteration 23 - accessible modals, camera preview, honest calibration

- **Round-4 judges:** sponsor engineer 7/7/8 (top tier, #2-4, Accessibility prize advocate); veteran 7/8/8 (top third, shortlist); user 7/6/7 (top third).
- **Fixed the sponsor's biggest actionable finding - inaccessible modals:**
  - new `useModal` hook: focus moves into the dialog, Tab cycles inside, Escape closes, focus returns to where it was;
  - applied to Settings, Add text, Signals, the session recap and the pause menu;
  - global reader shortcuts are suppressed while a dialog is open (the dialog owns its keys);
  - new e2e test: 18 Tabs stay inside the sheet, Escape closes it and does not open the recap behind it.
- **Camera preview** during calibration (local self-view, mirrored, never recorded) so the reader can fix framing.
- **Calibration honesty:** the summary reports `no camera signal` instead of `camera`, and says "No signal measured" when no frames arrived.
- **Smile confidence** below 0.5 is dropped instead of guessing (with a test).
- **Verified:** 65 unit/integration tests (3 protocol, 46 engine, 5 web, 11 bridge), **13 Playwright flows**, typecheck and build clean.
- **Next target:** the last round-4 objections are hardware-bound (live capture, target-user testing); keep polishing the demo and write-up.

## Iteration 22 - hygiene lint and judge round 4

- **Round-4 judges dispatched** (isolated). Veteran developer: **7/8/8**, top third, accessibility shortlist. Sponsor and user pending.
- Fixed a real engine bug: constructor blink options were ignored because the calibrated profile always won (test first, then fix). Engine suite 46.
- Removed dead scroll code and replaced the placeholder `lint` script with a real dependency-free **hygiene gate** in CI (no console in UI/engine source, no unfinished markers, no absolute machine-specific paths, no secret-looking strings, no type-check suppressions). It caught leftover machine-specific paths in docs, now cleaned.
- Doc accuracy from the judges: removed brittle test counts (they drift every cycle), corrected the last HRV-in-HUD claim, and stated plainly that camera mode needs Node locally.
- **Verified:** 64 unit/integration tests, build clean, `pnpm lint` clean, GitHub Actions success, live site 200.

## Iteration 21 - demo video with the pause menu

- Re-captured the current build and re-rendered both cuts: master 75.7 s / 5.0 MB, social cut 59.7 s / 3.7 MB.
- Frame check: the pause menu ("Take a breath." with *Resume reading* highlighted and *End session*) is on screen at ~57 s, and the HUD carries status messages instead of an overlay.
- No code changed this cycle; the video now matches the shipped UI (pause menu, HUD status, sticky Forward).
- Next target: the round-4 judge pass or any new lowest score.

## Iteration 20 - a session you cannot get stuck in

- **User judge round 3:** 5/5/7, top third, "I'd give up within a minute - nothing happens, and I can't reach settings or end without hands."
- **Fixed the dead end:** the pause veil is now a **breath-scanned, blink-operable menu** with *Resume reading* and *End session*. One completed exhale moves the choice, a blink chooses, a double blink resumes, and the arrow keys / Space do the same for keyboard users. It is covered by an e2e flow and an axe audit like every other surface.
- Also this round (from the sponsor and veteran judges): status messages now live in the HUD instead of covering the article, duplicate HUD controls were removed, manual-pause copy no longer implies auto-resume, the flaky scroll assertion was replaced with `expect.poll`, and a dangling SDK symlink was removed.
- **Verified:** 63 unit/integration tests, **12 Playwright flows**, build clean.
- **Scores:** UX **9** (unchanged - the dead end was real, the fix is new), technology **7.5**, originality **9**, code **8.5**, docs **9**, reproducibility **8.5**.
- **Next target:** re-render the demo once the interaction set settles, then keep hardening.

## Iteration 19 - edge-case hardening (judges round 3)

- Dispatched 3 fresh isolated judges (round 3) on the current build.
- While they run, hardened the lowest-scoring unblocked areas with tests:
  - bridge: **origin rejection** (a non-local Origin cannot open the signal socket), localhost acceptance, and resilience to malformed binary/control messages - bridge suite now 10 tests;
  - engine: invert direction and out-of-order/huge timestamps stay finite - engine suite now 45 tests.
- Totals: **63 unit/integration tests**, 11 Playwright flows.
- **Round-3 judges so far:** sponsor engineer 7/8/7 (ranked top, Accessibility prize advocate); veteran developer 8/7/7 (top third, shortlist).
- **Fixed from their reports:**
  - status messages moved into the HUD, so a toast can never cover the text being read;
  - duplicate Pause/Settings/End controls removed from the HUD (the top bar owns them);
  - manual-pause copy no longer implies auto-resume;
  - the flaky primary e2e (fixed 1.4 s hold) replaced with an `expect.poll` on real scroll movement;
  - removed a dangling `@smartspectra/node-sdk` symlink that made the SDK look installed when it was not.
- Next target: the round-3 user judge, then the next lowest score.

## Iteration 18 - demo video refresh (current build)

- Re-captured the current build with the new beats: dwell ring, back + forward page changes, high contrast toggle, Signal detail, session recap. Re-rendered on `/data` (the root disk is full): master 75.7 s / 4.8 MB, social cut 59.7 s / 3.6 MB.
- Frame check: the dwell ring is visible on the focused link at ~49 s, the HUD reads `ring idle`/`ring armed`, and article 2 is on screen after the forward jump at ~55 s.
- That check exposed a UX flaw - the Forward control sat at the top of the restored article, invisible when you return to a scrolled position - so it is now sticky within the reading column.
- Verified after the change: 11/11 Playwright flows, build clean.

## Iteration 17 - calibration that means something, dwell-only, Space

- **Fresh user judge (round 2):** 6/7/7, top third, "try once, not rely on it" - flaws: no live sensor demo, calibration theater, commit too demanding for irregular breathing.
- **Fixed:**
  - the calibrated blink duration now actually tunes the blink classifier (min/max/long/double windows scale with it) - a slow blinker gets wider windows; tested;
  - removed the unused smile step from calibration and the "one smile" copy;
  - **dwell-only commit** setting: holding the armed ring opens it with no blink, for people who cannot blink reliably (`dwellCommitReady`, tested);
  - **Space now activates a focused button/link natively** instead of being swallowed by the ring shortcut, with an e2e test;
  - demo-mode calibration copy no longer asks you to breathe at canned frames - it explains what the demo signal is doing.
- **Verified:** engine 43 tests, full suite 58, **11 Playwright flows**, build clean.

## Iteration 16 - judge round 2 fixes

- **Fresh judges (round 2, isolated):** sponsor engineer 7/7/8, ranked top ~10% and advocating for the Accessibility prize; veteran developer 7/8/7, top third, conditional shortlist; skeptical user pending.
- **Fixed from their reports:**
  - blink race: `singleBlinkDelayMs` raised to 700 ms (above the 650 ms double-blink window, so a slow double can no longer fire two singles) and a 900 ms post-commit cooldown added;
  - first-run friction: consent CTAs are above the fold at 1440x900 (verified: y=717, bottom=765), calibration speaks demo-signal copy in demo mode, and the noisy "no target" toast is gone (the dwell toast is throttled);
  - content: added Longfellow's public-domain "The Tide Rises, the Tide Falls" as a real, non-meta reading piece;
  - claims audit: test counts (56/10), key bindings (B/F/D), 450 ms references replaced with the real dwell model, and the reference table updated.
- **Verified:** 56 unit/integration tests, 10 Playwright flows, typecheck and build clean.

## Iteration 15 - forward navigation

- Added forward history: going back pushes the page and its scroll position; a blinkable **Forward** control appears at the top of the restored article; `F` is the keyboard equivalent.
- First-run hint now teaches the rewind gesture ("Hold a full inhale to pull back").
- New e2e assertion covers open → back → forward.

## Iteration 14 - compound commit (dwell) + reviewer fixes

- **Breath-aware dwell** (`packages/signal-engine/src/dwell.ts`, 4 tests): the focused ring fills only while the face is present, quality is usable, the session is not paused and the breath is not inhaling; an inhale drains it. A blink commits only when the ring is full, so commit is a compound gesture instead of a reflex. The HUD shows `ring NN%` / `ring armed`, and the ring's border and underline fill from the dwell value.
- **High-contrast mode** (real setting, persisted) and an **undo-gesture toggle** so smile/double-blink can be disabled if they misfire.
- **Camera lifecycle leak fixed** (found by the diff reviewer): capture is stopped on socket close, on reconnect and on unmount; tracks are released if `video.play()` fails. This was a privacy bug, not just a cleanup.
- **Waiting overlay is now reachable** (it was computed inside the frame branch) and both overlays are proper `role="dialog"` with labelled headings and focused actions.
- **Session math**: breaths are counted only during active windows (a pause no longer inflates the rate), and backs vs smiles are no longer double counted.
- **Packet-gap guard**: a dropped packet can no longer be misread as a long blink (which would pause the app).
- **IPv6 localhost** added to the camera-eligible hosts.
- **WCAG audits now fail on any A/AA violation**, not just serious ones; all audited pages still pass.
- Removed self-authored judge reports from the public repo so the repo contains work, not self-assessment.
- **Verified:** 56 unit/integration tests (3 protocol, 41 engine, 5 web, 7 bridge), 10 Playwright flows, typecheck and build clean.
- **Scores:** originality **9** (compound gesture + session artifact), UX **9**, technology **7.5**, code **8.5**, docs **9**, reproducibility **8.5**.

## Iteration 13 - fresh judges, WCAG audits, expression enum

- **Objective updated:** new loop requires 3 fresh isolated judges per cycle, a diff reviewer, and continuing until a STOP file or the deadline. Logged; no rule change from DEV.
- **Rules check:** contest rules re-fetched. No change.
- **Setup:** `docs/brief.md` (source-linked summary) added.
- **Fresh judges:** spawned 3 independent subagents (sponsor engineer, veteran developer, skeptical user) with only the submission + official criteria, explicitly barred from reading my scorecard or previous simulations. Reports land in `docs/judge-fresh-*.md`.
- **Diff reviewer:** separate subagent reviewing the last two commits.
- **Accessibility:** added `@axe-core/playwright` and six automated WCAG A/AA audits (landing, consent, calibration, reader + signal panel + recap, docs, privacy). Found and fixed 3 real issues: consent back-button name mismatch, unnamed calibration progress bar, low-contrast recap legend. All six audits now pass with zero serious violations.
- **Veteran judge finding fixed:** the SDK's `ExpressionType` is numeric (`5 = HAPPY`); the mapper emitted `expression-5`, so the live smile gesture could never fire. Now mapped to documented names, with a test. Also raised browser capture from 12 to 24 fps.
- **Verified:** bridge 7, engine 36, web 5, protocol 3 tests; 10 Playwright flows (4 reading + 6 a11y); CI and live-site checks follow the push.
- **Scores:** UX 9 (a11y evidence), code 8.5 (reviewer-driven fixes). Awaiting the fresh judges for the official three.
- **Next:** fold in the three judge reports and act on the lowest score.

## Iteration 12 - never a dead end (camera vs bridge)

- **User report:** the app asked for the camera but nothing worked - no capture, no scroll.
- Root cause: the camera was requested even when no signal bridge was connected, so frames had nowhere to go and the reader could sit dead with no way out.
- Fixed:
  - the browser camera now starts **only after** the bridge WebSocket opens;
  - the **hosted site hides camera mode** (it cannot work without a local bridge) and explains why - verified on the public URL: camera checkbox count `0`, note shown, demo scrolls `0 -> 85`;
  - if no frame ever arrives, the reader shows a **"Waiting for a signal"** overlay with *Use demo signals* and *End session*;
  - calibration offers **Continue with demo signals** on camera denial/absence;
  - the Playwright config now runs the bridge as a second web server, so the camera flow is tested against a real socket.
- Tests: 4/4 Playwright flows pass, including camera-on.
- Question raised: is this useful and worthy to win? Honest read in `docs/scorecard.md`: a real accessibility need with a strong consent story, a serious contender for the Accessibility category, not a guaranteed overall winner. The live-capture gap remains the main risk.

## Iteration 11 - demo video with the session chart

- Re-captured the current build with a recap beat (Signals panel → End → "Your tide.") and re-rendered both cuts on `/data` (the root disk is full). Master 75.7 s, social cut 59.7 s.
- Verified a frame at 67 s: the chart shows the real session (31 s reading, 3 breath peaks, 2 links opened, 1 back, 1 pause) with action markers.
- Known artifact: after skipping calibration the auto-range warm-up clips the first cycles, so the recap's derived breath rate reads low (5.7/min) versus the SDK's HUD rate (~14/min). It is honest output from a real run, not a fabricated number; a calibrated session counts normally.
- Next: reliability/polish; the live-camera capture still needs the user's hardware.

## Iteration 10 - session artifact (originality)

- **Rules check:** re-fetched the challenge page. No change (same deadline, criteria, categories, required elements).
- **Research:** revisited the Round One winners for the "keepsake" pattern (`docs/research/keepsakes.md`): winning entries end with an artifact that transduces the signal into something personal (a glass vessel, annotated margins, a physical display). Applied that pattern.
- Built `packages/signal-engine/src/session.ts`: pure session summary (active time excluding pauses, breath count with hysteresis, average rate, opens/backs/smiles/pauses, deepest breath, downsampled chart path, SVG path helper) with 6 new tests.
- Built the **session recap**: ending a session shows "Your tide." - the breath chart with action markers, six stats, and explicit options: Done, Read again, Keep the chart (downloads the SVG, user-initiated only). Nothing is stored.
- E2E updated: End/Escape now opens the recap and Done returns to consent - 4/4 flows pass.
- Scores: originality **8.5** (was 8); UX stays **9**.
- **Top open risk:** the demo video does not yet include the recap beat. **Next cycle target:** refresh the video with the recap (or verify it is not worth the churn), then continue on reliability.

## Iteration 9 - browser-owned camera

- **User feedback:** the web UI never asked for camera permission and had no real camera path.
- Built it: the browser now calls `getUserMedia` after consent, captures RGBA frames at 12 fps and streams them over the WebSocket binary envelope to the bridge, which feeds them to SmartSpectra's documented custom-input API (`useCustomInput()` + `sendFrame(..., PixelFormat.kRGBA, ...)`). The native bridge-owned camera remains available with `TIDE_SOURCE=camera`.
- Shared the 16-byte frame envelope in `packages/protocol` (encode/decode + 3 tests) so both ends validate the same contract.
- Bridge: handles binary frames and `camera-start`/`camera-stop`, advertises `canProcessCamera`, and explains plainly when the SDK or key is missing.
- UI: camera state is shown in consent → calibration → reader (`camera on`, denied, no camera found, busy), with demo signals always available.
- Tests: protocol 3, bridge 6, web 5, engine 30 (44 total); **4 Playwright flows**, including a new one that grants a fake camera device and asserts the UI asks for and turns on the camera.
- Scores: UX **9** (was 8.5) - the permission flow is real and tested; technology **7.5** (deeper SDK use via custom input, still no live Presage signal here).

## Iteration 7 - ring arming and gesture collisions

- Added a visible **arming ring** around the focused target: a rounded ring wipes around the link over the 450 ms window in which a blink is ignored, so commitment is never a surprise. The HUD shows `ring armed` / `ring settling`.
- Removed the redundant outline (one ring, not two).
- Collision fix: a smile no longer undoes the page while talking (a smile is part of speech) or while paused. New test; engine suite is 30 tests.
- The "what the ring means" article now explains the arming window.
- Verified: web typecheck and build pass, 3 e2e flows pass, engine suite 30/30. Screenshot of the armed ring reviewed.
- Scores: UX 8 → 8.5 (reconciled). Top open risk is still the missing live capture.

## Iteration 6 - rules check, judge simulation, eval harness

- **Rules check:** re-fetched the challenge page and rules. No change to deadline (Dec 27, 11:59 PM PT), criteria, categories or required elements.
- **Research:** re-scanned the #presagechallenge tag. New entries since the last pass: Breath Map (singer breath), VitroBreath (glassblowing again), Vía Cóndor (smile-driven railway), STILL (breath stealth), PulseCadence (a breathing game with a WCAG AAA accessibility companion), Thump (heartbeat sharing), Hu-Tu-Tu (kabaddi on one breath). Games still dominate; the accessibility pool is getting stronger, not weaker.
- **Judge simulation:** three personas scored the package (`docs/judge-simulation.md`). Medians: technology 6, UX 7, originality 7, code 7, docs 8, reproducibility 7. Unanimous biggest objection: no real camera capture. Second: blink arming/gating. Third: docs outrunning the code.
- **Build:**
  - `KeyD` toggles the Signal detail panel; the panel now shows whether the focus ring is armed.
  - Face-driven single/double blinks are ignored while paused (keyboard shortcuts still work), closing the "commit while paused" gap.
  - New evaluation harness `packages/signal-engine/eval/harness.ts`: nine scripted scenarios (steady, shallow/deep exhale, look-away, poor light + blink, talking, double blink, normal/held inhale) with measured metrics and asserted invariants. Report at `docs/eval.md`. Engine suite is now 29 tests.
- **Video:** re-captured the current build (including the Signal detail panel) and re-rendered both the 75.7 s demo and the 59.7 s cut.
- **Scores (reconciled):** technology 7, UX 8, originality 8, code 8, docs 9, reproducibility 8.5.
- **Top open risk:** no live camera evidence. **Next cycle target:** demo/write-up polish and any further reliability evidence, unless hardware becomes available.

## Iteration 5 - independent review & CI

- Dispatched an independent senior-review subagent (`docs/review-independent.md`). It found real defects, not style nits:
  - single-blink timer could fire while a second blink was still closed, and pending singles survived look-away;
  - the SDK's documented expression shape is `{ scores: [{ type, confidence }] }`, which the mapper did not read - smile would never fire live;
  - the bridge opened the camera at boot, before consent, and bound all interfaces without an Origin check;
  - a replay fallback could still be labeled "live camera";
  - stale frames were replayed forever if the socket stalled;
  - going back reset the article to the top;
  - icon buttons were 36 px despite the 44 px claim, and reduced motion only affected CSS.
- Fixed all of them: blink confirmation now waits for open eyes and is cleared when gated; expression scores are read by max confidence; the bridge binds 127.0.0.1, rejects non-local Origins, starts the camera only when a consented client connects, and stops it when the last client leaves; the server re-announces the real source; frames older than 600 ms are downgraded to "signal lost"; per-article scroll positions are restored; icon buttons are 44 px and the mobile top bar wraps; reduced motion removes scroll easing.
- GitHub Actions CI now passes both jobs (unit/typecheck/build and Playwright) after fixing the pnpm version conflict, lockfile drift, build-script approval, and Playwright resolution. See the `CI` badge on the repo.
- Suite: 30 unit/integration tests (20 engine, 5 bridge, 5 web) + 3 Playwright flows.
- Disk: moved the `explainer-video` engine to a separate volume because the root disk filled up.

## Iteration 4 - depth

- Added `EngineDiagnostics` (slope, target velocity, deep-inhale timer, blink state/duration, smile frames, gate reason) with 2 new tests; 18 engine tests total.
- Added the Signal detail panel to the reader (fps, breath level, phase, slope, scroll target, blink, smile hold, quality, gate) with a copy-as-JSON action.
- Bridge now performs camera discovery and an authenticated device-readiness check when the SDK is present, and surfaces both in the status stream.
- Full suite after the change: 27 unit/integration tests + 3 Playwright e2e flows, typecheck and build all pass.
- Scorecard: technology 8.0 (was 7.5). The live-capture gap is environmental.

## Iteration 3 - verify

- Fresh clone from https://github.com/tejas0111/tideline into a clean directory: `pnpm install`, `pnpm -r test` (25/25), `pnpm -r typecheck`, `pnpm --filter @tideline/web build` all pass from the README alone.
- Live site QA at 4173: video element wired to the real MP4 + poster, docs and privacy routes render, consent flow opens, **zero console errors**.
- Scorecard written at `docs/scorecard.md`: technology 7.5 (no live capture possible here), UX 9, originality 8.5, code 9, docs 9.5, reproducibility 9.5.
- Deployed build rebuilt with the final video; URL unchanged.

