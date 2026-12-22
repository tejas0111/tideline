# Fresh-eyes veteran judge - Tideline

**Judge profile:** senior developer, hundreds of hackathon demos, no access to the team's self-assessment or prior scores. I read README.md, docs/submission-draft.md, docs/design/spec.md, docs/video-script.md, docs/eval.md, the source under apps/ and packages/, the screenshots in shots/, sampled the 75 s demo video, ran the test suite, and scanned the Round Two field at dev.to/t/presagechallenge.

## Verdict at a glance

| Criterion | Score |
| --- | --- |
| Use of underlying technology | **7/10** |
| Usability and user experience | **7/10** |
| Originality and creativity | **8/10** |
| Overall | **22/30 - top third; shortlist yes** |

---

## 1. Use of underlying technology - 7/10

**Starting point 5, moved up by real evidence.**

- The bridge requests all three bundles - `[...breathingMetrics, ...cardioMetrics, ...faceMetrics]` - and disables telemetry (`apps/bridge/src/sources/smartspectra.ts:99-104`). That is a deliberate, checkable use of the SDK, not a decorative import.
- Multiple SDK outputs are actually wired into decisions: chest/abdomen traces drive scroll velocity (`packages/signal-engine/src/engine.ts:110-145`), blink detection commits, expression classification undoes, presence and validation status gate every action (`engine.ts:144-167`, `264-283`). Cardio is decoded, displayed and explicitly never used to decide - an honest choice (`README.md:34`, `SignalsPanel.tsx:30-33`).
- The validation-code table translates SDK status codes into human hints and quality levels (`apps/bridge/src/mapping.ts:105-131`), and the protobuf field mapping matches the installed 3.5.0 generated types (upperTrace/lowerTrace, blinking.detected, ExpressionScore.scores).
- Both SDK input modes are implemented: native camera/file (`smartspectra.ts:142-167`) and browser-owned frames via `useCustomInput`/`sendFrame` (`smartspectra.ts:174-185`, `useSignalStream.ts:79-105`). A shared `SignalFrame` contract crosses bridge and UI, and the bridge is localhost-only with an origin check (`server.ts:43-55`).
- 47 unit/integration tests pass locally (36 engine, 6 bridge, 5 web helpers), including a real WebSocket demo stream.

**Why not higher:**

- The only demonstrated signal path is synthetic replay. There is no camera and no API key in this environment (`README.md:143`, `docs/eval.md:30`), and the hosted site cannot offer camera mode at all (`Consent.tsx:12, 74-89`). A judge can read the SDK code but can never see SmartSpectra produce one real frame here.
- Concrete live-path defect: `expressionLabel` maps the SDK's numeric `ExpressionType` enum to `expression-5` (`mapping.ts:54-55`; HAPPY = 5 in the generated types), while the engine's smile test is `/smil|happy|joy|grin/` (`engine.ts:246`) and calibration uses the same regex (`Calibration.tsx:48`). On real SDK data the smile gesture - a headline feature - silently never fires.
- Pulse/HRV is surfaced as context only; the cardio bundle adds HUD numbers, not behavior. Honest, but a shallow use of one of the three requested bundles.

This is a genuinely integrated use of the technology with one foot in "verified behavior" and one in "carefully written but never executed". That is a 7, not an 8.

## 2. Usability and user experience - 7/10

**Starting point 5, moved up by a coherent, accessible product.**

- The visual language is distinctive and legible: editorial serif type, a calm palette, a real reading column rather than a dashboard (`shots/01-landing.png`, `04-reader.png`, `09-signals.png`). It does not look like a template.
- The flow is complete: consent with concrete data facts (`Consent.tsx:28-56`), calibration with a skip path (`Calibration.tsx:142`), reader, session recap (`SessionRecap.tsx`), settings for text scale, sensitivity, inversion and reduced motion (`reading.ts:27-39`).
- Safety and honesty are visible in the UI: quality banners, a pause veil, a "Signals" panel exposing the decision chain, a "DEMO SIGNALS" chip, and a stale-frame guard that fakes absence rather than guessing (`Reader.tsx:303-310`).
- Keyboard fallback covers every gesture (`Reader.tsx:409-453`), 44px targets and `prefers-reduced-motion` are in the CSS (`styles.css:253, 1678, 2140`), and the focus ring has an explicit armed state before a blink can commit (`Reader.tsx:196-199`, `Hud`).
- The demo is one click and needs no hardware or key - the right call for judges.

**Why not higher:**

- The core loop has no evidence from the people it is for. No user study with motor-impaired readers (`README.md:146`), and breath scrolling is acknowledged to be tiring (`README.md:144`). For an accessibility product that is the central UX question, not a footnote.
- Latency and the "Midas touch" blink problem: a single blink is confirmed 500 ms late (`engine.ts:59`), then the focus ring must have been armed 450 ms (`Reader.tsx:196-199`) - about a second from closure to action. Worse, ordinary involuntary blinks while reading count as singles once a target has been focused for a while; the arming window only protects the moment right after focus moves. Real readers blink 15-20 times a minute, so false activations are a plausible failure mode that the synthetic demo cannot reveal.
- Browser camera capture runs at 12 fps (`useSignalStream.ts:30`), which is marginal for blink detection - a short blink can fall between frames - and pushes ~1.2 MB RGBA frames per capture over the WebSocket.
- Minor: the "Resume reading" button cannot clear a look-away pause because `paused` is an OR of away and manual, and `togglePause` only flips the manual flag (`engine.ts:79-87, 207-211`).

Strong craft, unproven core. 7.

## 3. Originality and creativity - 8/10

**Starting point 5, moved up by a real interaction idea.**

- Breath as a continuous analog scroll with line-locked detents is a genuinely fresh control model - "the difference between a scrollbar and a steering wheel" is earned in `Reader.tsx:322-333` and the line-lock state machine. It is not a breath visualizer with a button bolted on.
- The four-verb grammar maps each verb to a signal with the right bandwidth (move = continuous breath, commit = discrete blink, undo = different gesture, wait = presence), and the submission explains the reasoning (`submission-draft.md:52-61`).
- Small creative artifacts: the end-of-session tide chart drawn from your own breath, never saved unless you keep it (`SessionRecap.tsx`), and the signal-detail panel that shows the decision chain instead of a magic number (`SignalsPanel.tsx`).
- In a field crowded with breath games, HRV visualizers and webcam toys, an accessibility-first reading desk is a distinct angle rather than another "webcam sees your vitals" demo.

**Why not higher:** the ingredients are not new - sip-and-puff and switch access already use breath and discrete commitment, and the submission says so. Smile-as-back is the most gimmicky part of the grammar, and the whole experience is a web reader rather than a new sensing idea. The execution is what is original, not the premise. 8.

---

## The 3 worst flaws

1. **The live SmartSpectra path is unproven.** Every shown signal is synthetic replay; there is no camera or API key, and the hosted demo is demo-only. The judge has to take the integration on faith from source code that has never produced a real frame in this environment.
2. **The live smile gesture is broken by the expression-enum mapping.** The SDK's numeric expression type becomes `expression-5`, which never matches the engine's `/smil|happy|joy|grin/` test, so "smile goes back" and the calibration smile step silently fail on real data. This is a concrete bug, not a limitation.
3. **The core hands-free loop is unvalidated and likely fatiguing/error-prone.** No motor-impaired user has tested it; single-blink confirmation plus arming gives ~1 s latency; involuntary blinks can activate focused links; breath scrolling is tiring; browser capture is 12 fps. The demo cannot expose any of this.

Minor: README test counts are stale (says 39 unit/integration and 3 e2e; actual 47 and 4), and the video's SDK proof card shows an idealized snippet rather than the real bridge code.

## Field ranking: top third

Round Two is full of breath games, webcam HRV toys, and one-note visualizers. Tideline's differentiators against that field are substance: a real gesture engine with tests and an eval harness, a bridge that maps several SDK bundles, a finished multi-page product with docs and privacy, and a credible assistive use case rather than a party trick. The common field failure - "webcam goes in, pretty animation comes out" - is exactly what Tideline avoids by making breath a control channel and gating actions on presence.

It is not top of the field because the one thing the challenge is about - SmartSpectra actually driving the app - is only shown in replay, and the accessibility claim is not backed by any user evidence. That puts it clearly above the median but short of the few submissions that would have to demonstrate live signal behavior.

## Would I shortlist it?

**Yes.** I would shortlist it and flag two questions for the live judging round: (1) can the team show one real SDK frame end-to-end, and (2) how many false link activations does a normal blinking reader produce in five minutes? If those hold up, it is a top-third, possibly top-five entry. If the live path stays unproven and blink false positives are high, it stays a beautifully built demo of an idea rather than a working reading aid.
