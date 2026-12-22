# Judge simulation - Tideline, Presage SmartSpectra Round Two

Date: 2026-12-22. Deadline: 2026-12-27.
Material reviewed: `README.md`, `docs/submission-draft.md`, `docs/design/spec.md`, `docs/scorecard.md`,
`docs/privacy.md`, `docs/video-script.md`, `docs/research/round2-field.md`, `docs/research/sdk-capabilities.md`,
`docs/design/red-team.md`, `docs/review-independent.md`, and the source in `apps/web/src`, `apps/bridge/src`,
`packages/signal-engine/src`.

The MP4 (`docs/demo/tideline-demo.mp4`, 75.7 s) could not be watched; the video is judged from its script and
from what the repo shows. No code was modified. `pnpm -r test` was run: 30 tests pass (20 engine, 5 bridge,
5 web helpers). The three e2e tests were not run here (no browser session in this pass).

Scores are 1-10. Each persona is independent and biased in a different direction.

---

## Persona 1 - Presage sponsor engineer

**Lens:** correct SDK use, telemetry and consent, signal handling, whether the camera signal actually drives
the product, and whether I would feature this on our developer blog.

| Criterion | Score | One-sentence justification |
| --- | --- | --- |
| Use of underlying technology | **6** | The SDK is genuinely load-bearing in the design - three metric bundles, `decodeMetrics`, validation gating, `enableTelemetry: false` in code (`apps/bridge/src/sources/smartspectra.ts:80-85`) - but nothing in the repo ever ran a real SmartSpectra packet through this adapter, and the mapping tests use hand-written objects rather than SDK-encoded protobuf. |
| Usability and UX | **7** | The grammar (breath moves, blink commits, smile undoes, look-away pauses) is coherent and the quality/focus feedback is visible, but an unarmed involuntary blink can still commit, pause does not block blink or smile events (`packages/signal-engine/src/engine.ts:156-161`), and the focus ring stays on a link when the face is gone. |
| Originality and creativity | **8** | A continuous multi-signal reading grammar is not represented in the verified Round Two field, but "breath + reading" is adjacent to Round One's Breathmarks and the originality is in the interaction, not the app category. |
| Code quality | **7** | Strict TypeScript, a pure engine with no DOM or camera coupling, and 30 passing tests are real, but there are dead exports, unused calibration fields, invented confidence values (`apps/bridge/src/mapping.ts:88`), and no contract test asserting `requestedMetrics` or `enableTelemetry`. |
| Documentation | **8** | The README, privacy page, ADRs and submission draft are unusually complete, but several claims have outrun the code (README says 27 tests, the tree has 30; "pulse and HRV are shown" while no web component renders HRV; "the camera starts only when you say so" is only true when the web client is the only bridge client) and the self-assigned 9/9.5 scorecard will not survive a hostile read. |
| Reproducibility | **7** | `pnpm -r test` passes from the tree and demo mode needs no hardware, but the live path needs a camera and an API key the repo cannot supply, the SDK is an optional peer dependency CI never installs, and the live site is an ephemeral sandbox URL. |

**Single biggest objection:**

> You have never run this against the real SDK. Until a real packet goes `decodeMetrics -> mapMetrics ->
> WebSocket -> TideEngine` and I can see which blink, smile and validation events it produces, "the camera
> signal drives the product" is a design document, not an integration. The expression path in particular was
> dead against the real message shape in an earlier snapshot; it has been patched, but it is still only tested
> against objects you wrote by hand.

Specific things I would open in review: `smartspectra.ts:105` uses wall-clock `Date.now() - startedAt` instead of
the SDK timestamp; `smartspectra.ts:96-98` maps `processingStatus` as `status === 3 ? running : starting` and
never reports stopped or errored; `mapping.ts:129` treats every validation code except 1 as "present";
`mapping.ts:88` fabricates `confidence: 0.9`. The WS bridge is now localhost-bound with an Origin check
(`apps/bridge/src/server.ts:23,39-47,154`), which is the right direction, but there is no per-session token.
The privacy page does not mention the SDK's AI Insights/LLM behaviour that other Round Two entries disclose.

---

## Persona 2 - Senior hackathon judge

**Lens:** working product, tests, repo hygiene, demo clarity, and whether this stands out from the 50+ breath
games I have already scored today.

| Criterion | Score | One-sentence justification |
| --- | --- | --- |
| Use of underlying technology | **6** | The repo contains a real adapter and a pure engine, but the 75-second demo I actually watch is a synthetic 5.2-second breath cycle through a labeled replay, so the technology score is earned by reading code, not by the product. |
| Usability and UX | **7** | Consent -> calibration -> reader is legible, the keyboard fallback lets me drive it in ten seconds, and the line-locked scroll plus focus ring are thoughtful, but the only automated browser coverage drives that fallback (`apps/web/e2e/reading.spec.ts`), so none of the gesture UX is verified end to end. |
| Originality and creativity | **7** | It is not another breath dragon and assistive reading is a real wedge, but on screen it is text scrolling slowly, and Hushkey and Quiet Lectern make stronger first impressions in the same field. |
| Code quality | **8** | The monorepo is cleanly split, tests pass, CI is wired with a Playwright job, and the engine is genuinely unit-testable, with deductions for committed QA/debug scripts (`apps/web/scripts/*.mjs`), a no-op lint step (`echo 'no lint configured'`), and an uncommitted `Reader.tsx` change in the working tree. |
| Documentation | **8** | The README could be the best in the field and the docs site is real, but 33 docs files against 31 source files buries the judge-facing signal, and the scorecard reads as self-congratulation rather than assessment. |
| Reproducibility | **8** | A fresh install runs the tests and the demo with no camera, key or network, which is more than most entries manage, though live mode and the sandbox-hosted site are not reproducible after the sandbox stops. |

**Single biggest objection:**

> Your demo is a labeled replay and your only browser tests drive the keyboard fallback. In a field where almost
> everyone hides behind a replay or a simulator, you have not given me one verifiable reason to rank you above
> the other 50 breath apps. The thing that makes you different - a working gesture grammar - is exactly the thing
> I cannot check.

Hygiene notes: the working tree is dirty at submission time (a `KeyD` shortcut in `Reader.tsx`), `docs/PROGRESS.md`
still opens at "Current iteration: 2", and the submission draft says "18 unit tests" for the engine while the
engine has 20. The video plan is clear and the MP4 is the right length, but the landing page's embedded video has
no `<track>` element and no transcript link, which is a bad miss for an accessibility entry.

---

## Persona 3 - Skeptical product person

**Lens:** who this is for, whether it beats existing assistive tech, whether a disabled user would actually use
it, and whether the privacy story is credible.

| Criterion | Score | One-sentence justification |
| --- | --- | --- |
| Use of underlying technology | **5** | The technology fits the problem on paper, but a multi-gesture breath interface with no user in the loop is a hypothesis, not an assistive product, and the camera-driven path is the one nobody has demonstrated. |
| Usability and UX | **5** | A long reading session is exactly where continuous breath-steering and blink-commit are most likely to fatigue or misfire, and there is no user study, no fatigue measurement, and no dwell arming to answer that. |
| Originality and creativity | **6** | Hands-free reading for people who cannot use their hands is a more valuable niche than another breath game, but breath + blink is established assistive-tech vocabulary, and the novelty is the combination rather than a new idea. |
| Code quality | **6** | From the outside, tests pass and the UI is polished, but known interaction bugs remain - pause does not gate commits, the ring persists without a face, recalibrate reloads the app (`Calibration.tsx:157`) - and those are the ones a disabled user would hit first. |
| Documentation | **7** | The limitations section is refreshingly honest and the privacy page is specific, but "the camera starts only when you say so" is a promise the bridge lifecycle does not fully keep, and the SDK's AI Insights behaviour is not addressed. |
| Reproducibility | **7** | The demo is one click and needs nothing, but a judge who wants to try the actual product needs a camera, a key, a local bridge, and a permanent URL that does not exist. |

**Single biggest objection:**

> No disabled person has touched this. You are asking me to believe that breath-scrolling a long article is
> comfortable and that a normal reading blink will not open a link, on the evidence of a synthetic demo and an
> honest paragraph saying you did not test it. Honesty is good; it is not evidence.

The privacy story is architecturally credible (no storage, settings only, telemetry off in code) and better than
most. It is weakened by the gap between the marketing sentence and the bridge lifecycle, and by not discussing
what the SDK itself does with data beyond telemetry.

---

## Aggregate

| Criterion | P1 | P2 | P3 | **Median** | Range |
| --- | --- | --- | --- | --- | --- |
| Use of underlying technology | 6 | 6 | 5 | **6** | 5-6 |
| Usability and UX | 7 | 7 | 5 | **7** | 5-7 |
| Originality and creativity | 8 | 7 | 6 | **7** | 6-8 |
| Code quality | 7 | 8 | 6 | **7** | 6-8 |
| Documentation | 8 | 8 | 7 | **8** | 7-8 |
| Reproducibility | 7 | 8 | 7 | **7** | 7-8 |

**Three lowest.** Use of underlying technology is the only criterion below 7 (median 6). The next tier is a
four-way tie at 7; broken by the harshest individual score, usability (5) and originality (6) are the most exposed,
both from the product lens. Documentation (8) is the only clear strength. The three official criteria are the
three weakest, which is the wrong shape for a prize submission.

**Blunt verdict.** This is an accessibility-category shortlist entry, not an overall winner on this evidence.
The overall prize requires an originality score that survives a 90-second glance; a page scrolling is quiet.
The accessibility prize is winnable only if Hushkey does not show a live session first.

---

## Top 3 concrete fixes, ranked by expected score gain

### 1. Capture one real SmartSpectra session and commit it as a replay source

**Gain:** use of technology 6 -> 8 (median), reproducibility +1. Everything else is capped by this.
**Why:** it is the only fix that answers "does the camera signal actually drive the product" for all three
personas, and it is the differentiator the field recon identified as white space.
**How:** add `--record` to the bridge, write decoded `SignalFrame`s plus raw validation codes to JSONL, and add a
replay source that streams the file verbatim. Record 60 s from a webcam (or `useFile` on a recorded clip if a key
is available). Put 10 unbroken seconds in the video with the raw chest trace, the validation status flipping when
the person leans out, and the page reacting. Label it live; keep the synthetic stream labeled synthetic. A judge
can then replay authentic noise, drift and dropouts without hardware.

### 2. Arm the commit, gate it, and trim the gesture vocabulary

**Gain:** usability 7 -> 8 or 9 across all three personas, technology +0.5, product UX +1.
**Why:** accidental activation is the failure a motor-impaired user cannot afford, and the current ring is
armed almost continuously against a 15-20/min reading blink reflex.
**How:** require a 700-900 ms dwell with a ring that visibly fills before a blink can commit; discard blink and
smile events while paused or when presence/quality is gone; clear the focus ring on no-face/poor-quality; cut
double-blink or long-blink from the user-facing vocabulary (keep one commit, one undo, one pause). Add a negative
demo: twenty seconds of reading with targets visible and nothing firing, then one deliberate blink.

### 3. One real accessibility user session, plus a claim-alignment pass

**Gain:** documentation 8 -> 9, product usability +1-2, originality +0.5 (grounded rather than asserted).
**Why:** every accessibility entry says "millions of people"; one real person is the only credible answer, and
the docs have accumulated claims the code does not support.
**How:** ten minutes with anyone who cannot use their hands normally - a broken arm, RSI, an elderly relative
with tremor, ideally someone with a motor disability - recorded with consent, one sentence in their words, and
the top complaint fixed or documented. Then correct: test counts (30, not 27; 20 engine tests, not 18), the HRV
"shown" claim, the camera-per-session wording, the 44 px claim (`btn.tiny` is 30 px), reduced-motion scope, and
"next link in reading order" (the code picks nearest-to-band, `packages/signal-engine/src/focus.ts:24-31`).
Cheap, and it raises trust with all three personas.

Honourable mention (fourth): an eval harness with an ablation over noise, dropout and latency, the way Updraft
does it. It would lift the technology score but not as much as a real capture, and it is more work.

---

## Field comparison

- **Hushkey** is the one to beat in accessibility. It is product-shaped: 15 s calibration, talking guard, four
  workspaces, dwell/keyboard/caregiver fallbacks, 72 unit + 28 Playwright tests. Tideline edges it on continuous
  breath control and on owning a complete reading task; Hushkey edges Tideline on tested robustness, fallback
  depth and user grounding. If Hushkey shows a live session and Tideline does not, Tideline loses the category.
- **Updraft** is the engineering benchmark: z-scoring, 30 Hz resampling, band-pass, One Euro filter, 320 ms lead,
  a 25-session eval harness and an ablation table. Tideline's engine is a 600 ms least-squares slope plus an EMA,
  with no eval harness. Tideline has the better task; Updraft has the better signal engineering.
- **Quiet Lectern** is the interaction-design benchmark: a clear thesis ("pulled, not pushed"), detectors tested
  against a 165 s scripted recording, and honest limits. Tideline's grammar is broader, but its detectors have
  no equivalent evaluation and its demo moment is less distinctive.
- **PulseCadence** is not documented in this repo's field recon, so no specific claim can be substantiated.
  Generically: a pulse-led entry has real physiological data to show, while Tideline deliberately keeps pulse
  and HRV decorative ("shown for context, never decides"). Tideline should not expect credit for cardio signals;
  its case rests on breathing, blink and expression.

---

## What would change my mind

- A committed real capture with a visible webcam inset and raw trace: technology 6 -> 8, and the video stops
  being "an animation of a breath".
- An armed dwell plus a negative blink test: usability 7 -> 8-9, and the product claim becomes testable.
- One named user and one measured task ("cold start to second article, no hands: 43 s"): originality and
  usability both gain, and the accessibility label stops being cosmetic.

Without at least the first two, Tideline reads as a well-documented, well-engineered demo of a reading aid -
stronger than most of the field on craft, weaker than the best of it on proof.
