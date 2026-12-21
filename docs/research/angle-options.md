# Angle options: eight directions beyond Tideline

> Research note, 2026-12-21. No code changed. Scores are my judgment, not measured results.
>
> Docs read: the SmartSpectra v3.5.0 index (`llms.txt`), Node.js/Electron guide, Node.js metrics guide, Node.js API reference, headless-testing-in-CI guide, data types, model cards and limitations, measurement quality, telemetry and privacy, and the SmartSpectra GitHub README. Tideline's own docs (`challenge-brief.md`, `DESIGN.md`, `PROGRESS.md`, `design/spec.md`, `design/self-critique.md`, `research/*`) were read for context.

---

## 0. What the SDK can and cannot do reliably

### Can do, with caveats

| Capability | What it actually gives you | Reliability notes |
| --- | --- | --- |
| Chest + abdomen breathing traces | Continuous waveform samples | The strongest continuous signal. Needs a **stationary** camera, visible chest, still subject, even light, no talking. 30 s before rate confidence is meaningful. |
| Breathing rate | Breaths/min with confidence and `stable` | `stable` at confidence ≥45. Model-card MAE 0.65 BrPM at ≥40, 0.52 at ≥50. Not a per-reading guarantee. |
| Pulse rate | BPM with confidence and `stable` | ~12 s to first reading; `stable` at ≥40. Handheld camera is acceptable. |
| Relative arterial-pressure waveform | Uncalibrated, unitless waveform | **Not blood pressure** and cannot estimate systolic/diastolic. |
| HRV (mean NN, RMSSD, SDNN, Baevsky) | Beat-to-beat aggregates | 60 s window; confidence 0 before that. `stable` at ≥50. RMSSD error is large (MAE 11.19 ms). Use as trend, not truth. |
| Face landmarks | 478 normalized x/y points | Works when the face is visible and roughly forward. No gaze direction, no head-pose field, no body pose. |
| Blinking | Binary detected flag over time | Usable, but single-frame events need debounce and a confirmation window. |
| Talking | Binary detected flag over time | Usable as a coarse "is speaking" signal. It does not give words. |
| Expressions | 8-class scores (angry, contempt, disgust, fear, happy, neutral, sad, surprise) | Best-effort, person-dependent. Never treat as ground-truth emotion. |
| EDA proxy trace | Slow skin-conductance proxy | First result needs >35 s. Sparse and slow; not a control signal. |
| Validation status | Codes + human-readable hints (no face, too dark, motion, chest not visible, frame rate low…) | Excellent for quality gating and setup UX. Debounce repeated codes. |
| Device readiness | `ready` / `limited` / `blocked` / `inconclusive` + reason | Requires authentication. Useful in setup, not in the core loop. |
| Video-file input | `useFile(path)` plays a recording through the same pipeline | Enables headless tests and an honest recorded-clip demo. **Still needs an API key and network.** |
| Custom frame input | `useCustomInput()` + `sendFrame()` | Lets you own capture. Still needs real face imagery for metrics. |
| Camera selection | `CameraSelection.default/front/back/byId` + discovery | Cross-platform; Linux/Windows may report `unknown` facing. |
| Telemetry opt-out | `enableTelemetry: false` | Default is **on**. The challenge requires disclosure; Tideline turns it off in code. |
| LLM Insights | `requestInsight(prompt)` → `insight` event | Optional, needs configuration and an AI service; disclose it. Not required for a strong entry. |

### Cannot do reliably (do not design around these)

- **Gaze / eye direction.** Landmarks and blinks only. "Look away" is presence/face-orientation inference, not gaze.
- **True emotion.** Expression classification is a best-effort classifier; never claim it reads feelings.
- **Blood pressure.** The arterial waveform is relative and unitless.
- **Apnea, breathing amplitude, baseline, respiratory line length, inhale/exhale ratio.** Explicitly unavailable; requesting them makes `start()` fail with `ConfigurationFailed`.
- **Multiple people.** More than one face blocks processing. No two-player or group design.
- **Motion-heavy play.** Large head/body motion, talking, chewing gum, handheld camera for breathing, dark clothing, striped patterns, flickering light all degrade or break measurement.
- **Offline operation.** Measurements authenticate against the SmartSpectra service. There is no offline mode.
- **Identity, speech content, hands, or body pose.** Face analysis only.
- **Fast, beat-level pulse input.** Pulse is a ~12 s estimate; HRV is a 60 s window. Breath is the only high-bandwidth control channel.
- **A "live" demo without a key.** In this sandbox there is no camera and no API key. The honest paths are replay of recorded/synthetic metric streams through the same `SignalFrame` contract, plus a documented real-SDK path for judges who have a camera + key.

Also note: the metrics guide lists `micromotionMetrics` (`GLUTES_MICROMOTION`, `KNEES_MICROMOTION`), but the data-types `MetricType` reference does not document them as a supported request. Treat that bundle as an undocumented oddity, not a feature.

---

## 1. How I scored

Five axes, 1–5 each, total out of 25:

- **Originality** — how distinct from the Round Two field and from prior winners.
- **Demo** — how legible and memorable the 90-second video can be.
- **Depth** — how much real signal engineering, calibration, state modelling and SDK surface the concept exercises.
- **Usefulness** — whether a real person would want it after the demo ends.
- **Feasibility** — buildable by 2026-12-27 in this sandbox (web app + Node bridge, no camera, no key, replay allowed and labeled), reusing what already exists where possible.

Tideline is compared at the end on the same axes. Feasibility is deliberately separate from the judging ceiling, because the contest judges technology use, UX and originality, while the deadline judges feasibility.

---

## 2. The eight directions

### 1. Holdfast

**One-line pitch:** A stealth game where the monster hunts your breath: hold it to disappear, but the longer you hold, the harder your heart pounds.

**Signals used:** Chest/abdomen breathing traces (breath envelope, hold detection), breathing rate, pulse rate + confidence (slow "stress/noise" meter), blink (peek / slip through a door), face presence + validation status (cover and quality gate).

**Why a judge would remember it:** The judge physically holds their breath while watching. The mechanic is unplayable without the SDK, and the inversion is elegant: the thing that keeps you alive (breathing) is the thing that gets you caught, while the effort of hiding makes your pulse rise and gives you away. That is a loop you can feel in ten seconds.

**Technical depth:** Real. Breath-hold is inferred from trace slope + amplitude + confidence (the SDK has no `APNEA` metric, so this must be a documented heuristic). Needs hysteresis, per-user breath calibration, pulse-lag handling (pulse is a ~12 s estimate, so it is a slow stress meter, not a fast input), adaptive monster hearing, blink debounce, quality gating, and a safety cap with a "breathe now" prompt. The replay harness can drive recorded envelopes through the same engine.

**Demo-ability in 90 s:** Excellent. 0–10 s: the monster approaches. 10–40 s: hold, with a visible breath meter flattening. 40–60 s: pulse meter climbs. 60–75 s: release and the monster turns. 75–90 s: one blink slips through a door. Clear, dramatic, and honest about the meters.

**Real-world usefulness:** An accessible one-input game; a breath-awareness training toy; a stress-resilience exercise that is actually fun. Not medical, and it must stay that way.

**Risk:** Safety framing around breath-holding (cap it, never encourage long holds, no medical claim). The Round Two field is crowded with breath games, so the hook must land instantly. Pulse responsiveness is slow. A horror aesthetic can read as generic.

**Scores:** O5 · D5 · T4 · U4 · F4 = **22/25**

**Verdict:** The highest demo ceiling of the eight, and the most reusable of the existing breath/blink engine.

---

### 2. Helm

**One-line pitch:** A hands-free control layer for the whole web: your breath is the joystick, a blink is the click, a smile is undo.

**Signals used:** Breath traces (continuous motion), blink (commit), expression (undo/cancel), face landmarks (head tilt for lateral movement, presence for pause), pulse/HRV (fatigue budget), validation status (quality gate).

**Why a judge would remember it:** A person browses a real page, opens a link, and types a word with no hands. It is Tideline's promise generalized from "a reader" to "the computer", which is exactly the gap the DEV curator has publicly asked for ("blink to click for accessibility").

**Technical depth:** High. Calibration, a mode state machine, focus management across arbitrary DOM, a scan keyboard with prediction, dwell + blink confirmation, fatigue budgeting, confidence gating, keyboard fallback, and a bridge that stays honest about which source is live. The hard part is not the signal; it is making a control layer feel predictable.

**Demo-ability in 90 s:** Strong but dense. 0–20 s: read and scroll. 20–40 s: open a link. 40–60 s: type "hello" on a scan keyboard. 60–75 s: smile to undo. 75–90 s: look away to pause. Needs tight editing to avoid feeling like a prototype tour.

**Real-world usefulness:** The highest of the eight. It is the product people with hand limitations would actually keep using.

**Risk:** Scope. A general control layer is a product, not a weekend feature, and a half-finished one demos worse than a focused game. It can also be read as "Tideline with more buttons" unless the typing and navigation flows are genuinely smooth.

**Scores:** O4 · D5 · T5 · U5 · F3 = **22/25**

**Verdict:** The best category play and the most useful; the riskiest to finish well.

---

### 3. Relay

**One-line pitch:** A voice for people who cannot speak and cannot type: mouth a word, blink to confirm, and the board says the rest.

**Signals used:** Face landmarks (mouth, brow, head tilt), blink, talking detection, breath (urgency/confirm modifier), expression (coarse intent), presence.

**Why a judge would remember it:** In the demo, a "patient" mouths one word and the board speaks a full sentence: "I'm in pain, please call my daughter." That is a ten-second emotional hit no dashboard can match.

**Technical depth:** High. Landmark geometry into a small, calibrated gesture alphabet; confidence gating; a phrase-prediction layer (local n-gram or a small model, so nothing leaves the machine); confirm/undo; caregiver setup; a no-audio-recording privacy story. It is real classifier engineering on top of the SDK's face metrics.

**Demo-ability in 90 s:** Strong if it works. 0–15 s: who this is for. 15–45 s: two or three mouth gestures. 45–70 s: phrases build. 70–90 s: the board speaks. If gestures misfire, the demo collapses; the fallback is a scripted replay with a clear label.

**Real-world usefulness:** Very high for ICU, post-op, ventilation, ALS, and locked-in patients. It fills a gap that blink-AAC grids handle slowly.

**Risk:** Mouth-shape reading from landmarks is the least proven part. It needs clinical input and careful claims (communication aid, not medical device). The field already has blink-AAC entries, so the differentiator must be the gesture + prediction speed, not "another blink board."

**Scores:** O5 · D4 · T5 · U5 · F3 = **22/25**

**Verdict:** The most meaningful concept, and the one most dependent on one unproven classifier.

---

### 4. Long Exhale

**One-line pitch:** A bedtime companion that slows with your breath, dims with your pulse, and puts itself away when you fall asleep.

**Signals used:** Breathing traces and rate, pulse rate, HRV trend, EDA (optional, slow), blink/face presence (doze detection).

**Why a judge would remember it:** The product's success condition is that you leave. A 90-second time-lapse of a room dimming as the breath slows, then the interface quietly closing when the face relaxes, is a strong visual poem.

**Technical depth:** Moderate. Adaptive pacing (target vs. actual), envelope following, HRV trend, a doze heuristic, graceful teardown, no storage. The interesting engineering is knowing when to stop leading and start fading.

**Demo-ability in 90 s:** Weak-to-moderate. The effect is slow and subtle, and a video has to compress minutes into seconds without looking fake. It needs a split-screen time-lapse and an honest "this is accelerated" label.

**Real-world usefulness:** High. Sleep onset is a real, universal problem, and a camera is less intrusive than wearing a ring.

**Risk:** Doze detection is unreliable; HRV needs 60 s; EDA needs 35 s; medical-adjacent sleep claims must be avoided. It may read as a screensaver rather than a product.

**Scores:** O4 · D3 · T4 · U5 · F4 = **20/25**

**Verdict:** Beautiful and useful, but the hardest to prove in the contest's 90 seconds.

---

### 5. Understudy

**One-line pitch:** An interactive story that reads your body back: it tightens when your pulse rises, waits when you hold your breath, and remembers what you flinched at.

**Signals used:** Pulse rate and trend, breathing traces/rate, HRV, blink (choices), expression (narrator tone), talking (optional).

**Why a judge would remember it:** The story notices them. A debug panel can show "arousal rising → the scene narrowed", making the adaptation visible instead of mystical. The ending is different because of how they sat through it.

**Technical depth:** Moderate-to-high. Arousal estimation with confidence, hysteresis, a narrative graph, per-session adaptation, and an honest "we sense arousal, not emotion" panel. The hard part is making adaptation feel authored rather than random.

**Demo-ability in 90 s:** Weak. A story needs a three-minute arc; a 90-second cut can show one branch and a signal overlay, which undersells it. Slow pulse and HRV windows make real-time reaction hard to see.

**Real-world usefulness:** Moderate. Entertainment first; possibly a gentle exposure/psychoeducation tool, but that needs care.

**Risk:** Pseudo-affect claims, slow signals, and the suspicion that the branch was scripted anyway. It is the easiest of the eight to dismiss as "a visual novel with a pulse graph."

**Scores:** O4 · D3 · T4 · U3 · F3 = **17/25**

**Verdict:** A good art piece, a weak bet.

---

### 6. Mochi

**One-line pitch:** A breathing companion for kids in hospital: Mochi matches your breath, mirrors your face, and blinks back.

**Signals used:** Breathing traces/rate, expressions, blink, face landmarks.

**Why a judge would remember it:** A child's face when the puppet copies their expression. It is the most human and least "tech demo" of the eight, and pediatric wellbeing is an underserved use of camera vitals.

**Technical depth:** Low-to-moderate. Kid-safe calibration, coarse expression smoothing, short sessions, no storage, parent/caregiver consent. The engineering is mostly UX and safety, not signal processing.

**Demo-ability in 90 s:** Excellent. A child breathes, the puppet inflates; the child smiles, the puppet smiles; a blink pets it. Instantly legible, no explanation needed.

**Real-world usefulness:** High for a specific audience (hospitalized children, anxiety, bedtime), if co-designed with caregivers.

**Risk:** It can read as a toy, expression classification is not validated for children, and hospital deployment needs ethics and adult consent. It is also the least "SDK-load-bearing" of the eight: a stuffed animal could do part of it.

**Scores:** O3 · D5 · T3 · U4 · F5 = **20/25**

**Verdict:** Charming and easy to build, but shallow on technology and originality.

---

### 7. Sonar Room

**One-line pitch:** An audio-first mystery you play with your eyes closed: exhale to ping the room, inhale to listen, blink to open what you find.

**Signals used:** Breath traces (ping strength, listening), blink (interact), pulse (ambient heartbeat/footsteps), face presence.

**Why a judge would remember it:** A camera game that does not need a screen. The judge can close their eyes and still play, which is a genuine inversion of the whole hackathon field. It is inclusive design, not a bolt-on.

**Technical depth:** Moderate-to-high. Web Audio spatialization, an echolocation scene graph, breath-envelope mapping, confidence gating, and a fully audio-driven UI. It also has to teach a blind player where to sit for the camera, which is a real design problem.

**Demo-ability in 90 s:** Weak-to-moderate in a video. Audio is hard to judge on a silent timeline; it needs a visual debug view and captions, or a live judge with headphones. The concept is stronger than the recording.

**Real-world usefulness:** High. Audio games for blind and low-vision players are rare, and the SDK's face requirement is satisfied by simply facing the camera.

**Risk:** Audio demos are hard to score; scope is large; it needs blind-user testing to be credible; expression metrics are irrelevant here, which may read as underusing the SDK.

**Scores:** O5 · D3 · T4 · U5 · F4 = **21/25**

**Verdict:** The most original and inclusive idea, and the hardest to communicate in a muted 90 seconds.

---

### 8. Second Draft

**One-line pitch:** A body-aware editor: read your draft, and it marks the sentences where you held your breath, where you blinked, and where your pulse rose.

**Signals used:** Breathing traces/rate, blink, pulse, expression.

**Why a judge would remember it:** The heatmap on the essay is personal and surprising. "The sentence that took your breath away" is a memorable product line, and the demo produces a tangible artifact at the end.

**Technical depth:** Moderate. Time-aligned text (auto-paced display, so no gaze is needed), per-sentence signal windows, calibration, confidence gating, and a replay harness. The insight is in the alignment, not in a big model.

**Demo-ability in 90 s:** Good. 0–15 s: paste an essay. 15–60 s: read a page at a paced rate. 60–75 s: the heatmap appears. 75–90 s: one sentence is rewritten and re-read, and the heat drops. A clear before/after.

**Real-world usefulness:** Moderate. Useful for writers, students, and anyone who wants to notice what their body already knows. Also a gentle alexithymia aid, if framed carefully.

**Risk:** Alignment is approximate; the reading could be seen as astrology with a camera. It needs an honest explanation of what is measured and a control (e.g., re-read a neutral text) to be credible.

**Scores:** O5 · D4 · T4 · U4 · F4 = **21/25**

**Verdict:** The cleverest small idea; a strong dark horse for the Accessibility/Wellbeing category.

---

## 3. Leaderboard

| # | Concept | Originality | Demo | Depth | Usefulness | Feasibility | Total |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | **Holdfast** | 5 | 5 | 4 | 4 | 4 | **22** |
| 2 | **Helm** | 4 | 5 | 5 | 5 | 3 | **22** |
| 3 | **Relay** | 5 | 4 | 5 | 5 | 3 | **22** |
| 4 | **Sonar Room** | 5 | 3 | 4 | 5 | 4 | **21** |
| 5 | **Second Draft** | 5 | 4 | 4 | 4 | 4 | **21** |
| 6 | **Long Exhale** | 4 | 3 | 4 | 5 | 4 | **20** |
| 7 | **Mochi** | 3 | 5 | 3 | 4 | 5 | **20** |
| 8 | **Understudy** | 4 | 3 | 4 | 3 | 3 | **17** |

**Tideline reference, same axes:** O4 · D5 · T5 · U5 · F5 = **24/25** today, because it is built and polished. On the three judging axes alone (O+D+T) it is 14, tied with Holdfast, Helm and Relay; the difference is that the new three have higher originality ceilings and more memorable demos, but carry real build risk. Feasibility is where Tideline still wins.

---

## 4. The bet

**Single bet: Holdfast.**

Reasons:

1. **It is the only concept where the SDK is the game, not an input method.** The monster hears your breath and your pulse. A judge cannot imagine the game working with a slider. That directly answers the "is the SDK load-bearing?" test that winners were praised for.
2. **The 90-second demo is the strongest.** It has a physical premise, a visible struggle, and a twist (hiding makes your heart louder). It can be cut with no dialogue.
3. **It reuses the existing investment.** Tideline's bridge, breath normalization, blink classification, smile latch and quality gating are most of the signal work. The new build is a game UI and a monster state machine, not a new pipeline.
4. **It has a clear category path.** Best Game or Interactive Experience, with a shot at overall. It is distinct from the Round Two breath-game crowd because the breath is *withheld*, not blown.
5. **The honesty story is easy.** It can state exactly what it infers (breath-hold heuristic, pulse as a slow stress meter), cap the hold for safety, and never make a medical claim.

**If not Holdfast, then Helm** (the best Accessibility/Wellbeing play and the most useful product) **or Relay** (the most moving story, if the mouth-gesture classifier can be proven in a day).

**If the priority is shipping something polished in six days, stay with Tideline.** It is still the highest-floor entry on this rubric. But it is the safest bet, not the most memorable one.

**Top 3 for the summary:** Holdfast, Helm, Relay.

---

## 5. What would change my mind

- If blink/landmark reliability in the replay harness turns out to be shaky, Relay and Helm drop fast; Holdfast survives on breath alone.
- If the demo video must be 90 seconds of uninterrupted live capture, Long Exhale and Understudy drop out; Holdfast and Mochi rise.
- If the judges weight real-world usefulness above spectacle, Helm wins.
- If the curator's "blink to click" comment is a strong hint, Helm or Relay wins the accessibility category; Holdfast competes in the game category instead.
- If safety review is strict about breath-holding, Holdfast needs a cooldown/breathing-prompt design from day one, or it should be a "hold to hide, breathe to move" mechanic with a cap.

---

## 6. Honest demo rules for this sandbox

Applies to all eight:

1. **Label every replay.** A visible `DEMO SIGNALS` badge, and no claim that the video is live.
2. **Share the contract.** Replay frames should go through the same `SignalFrame` / gesture engine as the live bridge, so the demo exercises the real logic.
3. **Ship the real adapter.** The `@smartspectra/node-sdk` code path (`useCamera`, `useFile`, `useCustomInput`, metrics decoding, `enableTelemetry: false`) must be in the repo and documented.
4. **Show the bridge log and SDK config** in the video or the README.
5. **Give judges a three-command live path** with a camera and a key, and a recorded-video path (`useFile`) if they have a key but no camera.
6. **Never fake a metric the SDK cannot produce.** No apnea claims, no gaze claims, no emotion claims, no blood pressure.
7. **Disclose telemetry.** Off in code; explain what it would send if enabled.
