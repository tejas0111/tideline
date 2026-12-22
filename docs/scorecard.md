# Judging simulation & scorecard

Self-assessed against the official criteria (use of underlying technology, usability/UX, originality/creativity) plus code quality, documentation and reproducibility. Scores are 1-10 and deliberately harsh; this is the "tired judge at entry 37" pass.

## Final scores

| Criterion | Score | Why |
| --- | --- | --- |
| **Use of underlying technology** | **8** | Real `@smartspectra/node-sdk` adapter: breathing + cardio + face bundles, `decodeMetrics`, validation-status mapping, camera discovery, authenticated device-readiness check, telemetry off, presence gating, and a pure engine that consumes every signal. A live Signal detail panel exposes the decision chain. Still not 9: this sandbox has no camera or API key, so the submission cannot show a live captured signal - only a labeled replay through the same contract. |
| **Usability / UX** | **9** | One screen, one job: consent → calibrate → read. Focus ring always shows what a blink will do; 450 ms arming prevents accidental activation; line-locked motion stops dead; look-away pauses; keyboard fallback; 375 px layouts; reduced motion; high-contrast palette (AA); empty/loading/error states; visible pause and end. No user study is the only real gap. |
| **Originality / creativity** | **8.5** | The continuous breath-as-joystick + blink-to-commit + line-lock grammar is not present in the verified field; the framing (no hardware, no tube, no gaze) is fresh. Docked because "breath + reading" is adjacent to a Round One winner (Breathmarks) and blink interactions are popular this round. |
| **Code quality** | **9** | Strict TypeScript across four packages, pure engine with no DOM/camera coupling, 27 tests (engine, protobuf mapping, real WebSocket integration, UI helpers), stable React link components, no dead debug code, small modules. |
| **Documentation** | **9.5** | README with hero, problem, quick start, architecture, SDK usage, privacy, stack rationale, limitations, roadmap; docs site (getting started, tutorial, concepts, reference, privacy); ADRs; submission draft; consent section written for the required template. |
| **Reproducibility** | **9.5** | A fresh clone from the public GitHub repo was installed, tested (25/25), typechecked and built in this environment from the README commands. Demo mode needs no camera, key or network. Live mode is documented but requires hardware. |

**Weighted feel:** ~8.8/10. Strong product, capped by the inability to demonstrate a live camera signal here.

## Independent judge simulation (cycle 6)

A separate agent scored the package as three personas (sponsor engineer, veteran hackathon judge, skeptical product person) without access to the video. Medians:

| Criterion | Median | Range |
| --- | --- | --- |
| Use of underlying technology | 6 | 5-6 |
| Usability / UX | 7 | 5-7 |
| Originality / creativity | 7 | 6-8 |
| Code quality | 7 | 6-8 |
| Documentation | 8 | 7-8 |
| Reproducibility | 7 | 7-8 |

Their single biggest objection from every seat: *the camera signal is never shown driving the product on real hardware*. The next two: blink commitment needs stronger arming/gating (fixed this cycle), and the docs must not outrun the code (audited and fixed).

**Reconciled scores** (between my own optimistic pass and the independent one): technology **7.5**, UX **9**, originality **8**, code **8**, documentation **9**, reproducibility **8.5**. The self-scores above are kept for comparison; the reconciled column is what I would defend to a judge. UX rose to 9 after the browser-owned camera path landed with an end-to-end test. The remaining gap in technology is environmental (no camera, no API key); originality would need a user study or a genuinely new interaction to move further.

## What the judge is comparing against

- **Hushkey** (breath + blink switch for limited hand mobility): the closest serious competitor. Stronger on discrete switch usability and testing, weaker on continuous control and shown live signal.
- **Updraft** (breath flyer): the engineering benchmark - 25-session eval and ablation table. Conventional game concept.
- **Quiet Lectern** (AI answers pulled by breath/lips): interaction-design benchmark, but Mac-only and a productivity audience.
- **Breath Dragon / Blink Fog / Breathbound**: breadth, blink evaluation, world-building respectively.

Tideline's edge: a full control grammar aimed at a disability use case, with calibration, hysteresis, quality gating, and a real reading surface rather than a toy. Its exposure: no live capture, and reading is quieter than a dragon.

## Iterations

1. **Iteration 1 (concept):** a breath-scroll reader with blink select. Weakness: no reason a judge would remember it; no distinction from "another breath app".
2. **Iteration 2 (sharpen):** added line-locked scrolling, blink arming with a visible dwell dot, deliberate-only rewind, look-away pause, focus hysteresis, end-of-article focus fallback, paste-your-own-text, and an honest multi-signal grammar. Competitor recon and a hostile red-team review drove the changes.
3. **Iteration 3 (evidence):** built the demo video from a real screen capture, verified the bridge end-to-end over WebSocket, and verified a fresh clone. Technology stays the lowest score because the environment has no camera; documented rather than faked.
4. **Iteration 4 (depth):** added a live Signal detail panel (slope, target, blink duration, gate reason, fps), engine diagnostics with 2 new tests, camera discovery and an authenticated device-readiness check in the bridge. Technology 7.5 → 8. The live-capture gap remains environmental, not a code gap.

## Known weaknesses (not fixed)

- No live camera footage: the build environment has no camera and no Presage API key. Replay is labeled everywhere.
- No study with motor-impaired users; no clinician/OT input.
- Breath control is tiring over long sessions; only a break nudge and pause exist.
- Expression classification is person-dependent; the smile has a blink alternative.
- The live site URL runs on the sandbox and is not permanent; the GitHub repo is.
- The 60-second social cut exists (`docs/demo/tideline-social-60s.mp4`) but drops the privacy section to hit the time limit.
