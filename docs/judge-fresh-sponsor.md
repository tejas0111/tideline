# Fresh sponsor assessment - Tideline

**Judge:** SubQ Savant 1.4, senior engineer at Presage (independent review)
**Date:** 22 December 2026
**Submission:** `/var/tmp/tideline`, HEAD `2d933a0`
**Criteria:** Use of underlying technology; Usability and user experience; Originality and creativity.

This review was formed only from the submission and the official criteria. I did not read
`docs/scorecard.md`, `docs/judge-simulation*.md` or `docs/PROGRESS.md`.

**What I ran:** `pnpm -r test` (47 tests pass: 36 signal-engine, 6 bridge, 5 web) and
`pnpm -r typecheck` (all four projects pass). I did not run the Playwright suite. I read the
README, submission draft, design spec, privacy, eval and video-script docs, the source under
`apps/` and `packages/`, the screenshots, and the demo video metadata (75.7 s, H.264+AAC, no
subtitle track). This sandbox has no camera and no Presage API key, so I could not exercise
the live path either.

## Scores

| Criterion | Score |
| --- | --- |
| Use of underlying technology | **7 / 10** |
| Usability and user experience | **7 / 10** |
| Originality and creativity | **8 / 10** |

---

## 1. Use of underlying technology - 7/10

Baseline 5. **+2** for a genuinely load-bearing, multi-signal SDK integration; **+1** for a
clean protocol/engine boundary with passing tests and an eval harness; **+1** for privacy and
honest degradation. **-1** because the live loop is never demonstrated; **-1** for fragile
gesture extraction and an unverified custom-input path.

**Positive evidence**

- The adapter is real code, not a mock: `apps/bridge/src/sources/smartspectra.ts:99-127`
  constructs `SmartSpectraSDK` with `[...breathingMetrics, ...cardioMetrics, ...faceMetrics]`,
  sets `enableTelemetry: false`, subscribes to `metrics`, `validationStatus`,
  `processingStatus` and `error`, decodes protobuf packets and emits one `SignalFrame`
  contract. `apps/bridge/src/mapping.ts:68-98` maps chest/abdomen traces, breathing rate,
  pulse, HRV, blink, talking and expression scores; `mapValidation` (lines 100-132) turns
  validation codes into presence plus user-facing hints.
- The SDK is load-bearing in all four interaction channels, not decorative:
  `packages/signal-engine/src/engine.ts:126-167` turns breath slope into scroll velocity;
  `213-239` classifies blinks; `242-262` latches smiles; `264-283` gates on presence. Remove
  SmartSpectra and the product is gone, as `docs/design/spec.md` claims.
- Privacy is implemented, not just promised: telemetry is off in code, no frames or vitals are
  persisted, and only display settings go to `localStorage` (`apps/web/src/lib/reading.ts:41-58`).
- Failure is handled honestly: stale frames are rewritten to no-face/unknown quality before
  reaching the engine (`apps/web/src/components/Reader.tsx:303-310`), and the engine zeroes
  velocity on poor quality, no face or pause (`engine.ts:144-154`).

**Negative evidence**

- The live sensor path is unproven. The README's "Known limitations" admits there is no camera
  and no Presage key in the build environment, and every frame in the demo video and hosted
  site comes from `generateDemoSession()` (`packages/signal-engine/src/demo.ts:26-79`). The
  submission's central claim - that real breathing drives the page - is never shown working
  anywhere a judge can see it.
- Blink handling is weaker than it looks. `frame.face.blink` is a boolean sampled from
  whatever metrics packets arrive (`mapping.ts:80`), and blink duration is the difference
  between packet timestamps (`engine.ts:213-239`). With a 60 ms minimum, 1500 ms maximum and a
  500 ms single-blink confirmation delay, this assumes a steady high-rate packet stream. No
  dedicated blink event, confidence weighting or dropped-packet handling is used.
- The browser camera path sends raw RGBA at 640x480 and 12 fps over the WebSocket
  (`apps/web/src/lib/useSignalStream.ts:100-105`), roughly 14 MB/s on localhost, and calls
  `useCustomInput()` with no frame transform (`smartspectra.ts:176-184`). The pixel-format and
  stride contract with the SDK is assumed, not verified.
- `@smartspectra/node-sdk` is an optional peer dependency (`apps/bridge/package.json:21-25`),
  so CI never compiles against, installs or exercises the real adapter.

## 2. Usability and user experience - 7/10

Baseline 5. **+2** for product craft and a coherent flow; **+1** for controls and fallbacks;
**+1** for honest consent and labeling; **+1** for responsive design, reduced motion and
documentation. **-1** because the hosted experience is demo-only; **-1** because calibration
can complete without any real gesture; **-0.5** for accessibility claims that outrun the app;
**-0.5** for a camera status message that can overstate what is happening.

**Positive evidence**

- The flow is complete and legible: landing, consent, calibration, reader, session recap, plus
  docs and a privacy page (`apps/web/src/App.tsx:56-65`). The screenshots
  (`shots/01-landing.png`, `04-reader.png`, `09-signals.png`, `11-recap.png`) show a coherent
  editorial identity, readable typography and a genuinely useful Signal detail panel.
- Real fallbacks and controls exist: a full keyboard map (`Reader.tsx:406-453`), pause/resume,
  settings, add-text, end session, a HUD with quality and ring state (`Hud.tsx`), and an
  end-of-session tide chart (`packages/signal-engine/src/session.ts`).
- Consent and labeling are unusually honest: the camera option is hidden off localhost with an
  explanation (`Consent.tsx:12,74-89`), demo frames are labeled "Demo signals - not a live
  measurement" (`useSignalStream.ts:179`), and the privacy page is specific rather than
  boilerplate.
- Responsive and motion-aware: mobile shots exist, and reduced motion is a real setting
  (`SettingsSheet.tsx:70-76`).

**Negative evidence**

- On the live site the camera path cannot be used at all; the bridge only exists on localhost
  (`Consent.tsx:12`), so the hosted judge experience is the synthetic demo, not the product.
- Calibration advances on fixed timers regardless of what the person actually did
  (`Calibration.tsx:53-92`): the effect moves to the next step when `dt >= step.ms`, and the
  final model falls back to `completedAt: null` / auto-ranging if no range was captured. A
  person can reach "Your tide is set" having performed nothing.
- The submission claims "high contrast" among the usability work
  (`docs/submission-draft.md:79`), but there is no high-contrast mode anywhere in
  `apps/web/src` (a text search for "contrast" returns nothing; settings expose only text
  scale, sensitivity, invert and reduce motion). There are also no audio or haptic cues, and
  no testing with the motor-impaired readers the product targets.
- Once `getUserMedia` succeeds the UI says "Camera on - processed on this device"
  (`useSignalStream.ts:97`) even when the bridge refuses to process frames for a missing SDK
  or API key (`apps/bridge/src/server.ts:157-166`); because `stream.live` stays true after
  `hello`, that bridge error is not shown in the reader banner
  (`Reader.tsx:494-501`).
- Minor polish: the transient toast overlaps body text in `shots/04-reader.png`.

## 3. Originality and creativity - 8/10

Baseline 5. **+2** for a distinct product concept; **+1** for the four-verb grammar; **+1** for
the tide-chart artifact and editorial identity; **+1** for using the SDK as a continuous
steering signal. **-1** because the primitives are borrowed and **-1** because the reading
surface is narrower than the idea.

**Positive evidence**

- The idea is specific: a hands-free reading desk, not another breathing game or vitals
  dashboard. Breath is analog velocity accumulated into reading-line detents
  (`Reader.tsx:322-337`), which is a more interesting use of the breathing trace than a gauge
  or a binary trigger.
- The Move/Commit/Undo/Wait grammar maps each verb to a signal with the right bandwidth
  (`docs/submission-draft.md:52-61`), and the session recap turns the reading into a personal
  tide chart rather than a generic stats screen (`packages/signal-engine/src/session.ts`).
- The visual identity - Fraunces/Newsreader, sand and teal, tide language - is distinctive and
  consistently executed, not a template.
- Using the continuous waveform as a steering input, with look-away as the safety channel, is
  a creative and appropriate reading of the SDK's capabilities.

**Negative evidence**

- The underlying patterns are established assistive technology: focus-then-commit from switch
  scanning, breath as a channel from sip-and-puff, presence gating from eye tracking. The
  novelty is the combination and the domain, not a new interaction primitive.
- The "reading desk" only reads bundled articles or pasted `.txt`/`.md` (`Reader.tsx:213-241`);
  it cannot read an arbitrary page, so the idea is narrower in practice than in the pitch.

---

## The three worst flaws

1. **The live sensing loop is undemonstrated and unverifiable.** No camera, no API key, all
   demo signals synthetic, the SDK an optional peer that CI never exercises. The one thing the
   product exists to prove is the one thing nobody can see working.
2. **Gesture extraction is fragile against real SDK packet timing.** Blink is a sampled
   boolean, duration comes from packet timestamps, a single blink waits 500 ms to confirm, and
   the ring adds 450 ms of arming. Irregular or dropped packets would break classification,
   and nothing in the tests models that.
3. **Accessibility is asserted more than delivered.** Calibration can finish without gestures,
   there is no high-contrast mode despite the claim, there are no audio/haptic cues, and there
   has been no testing with the people the product is for.

## Ranking against the field

**Top of the field.** The `#presagechallenge` tag is large (nine pages, mixing Round One and
Round Two), so I sampled the index and read the strongest-looking Round Two entries in full.
Tideline is in the top decile for completeness: a working hosted demo, a real SDK adapter, a
pure tested engine, docs, privacy, a captioned 75 s video and a coherent design.

Compared with the entries I read:

- **Hushkey** (accessibility switch) is the direct rival. It is broader as an accessibility
  tool - reading, quick phrases, media, call-for-help, session-log export, cancelable
  calibration and profile restore - and has far more test depth (72 unit, 28 e2e). Tideline
  wins on reading-specific UX, continuous breath control, visual craft and a judge-friendly
  public demo; Hushkey wins on accessibility breadth and validation.
- **PulseCadence** is strong on WCAG AAA framing and has 94 tests, but its SDK use is mediated
  by a Python bridge into a Cloudflare Worker and part of its sensing is in-browser rPPG, not
  SmartSpectra. Tideline's SDK integration is more direct and its product loop more focused.
- The breath-driven games (**STILL**, **Don't Wake the Cat**, **Breathbound**, **Quiet on
  Set**) are more immediately fun and some are more visually inventive, but they have less
  accessibility depth and less of a real-world argument.

## Would I advocate for it?

**Yes, for Best Accessibility or Wellbeing Use.** It is a thoughtful, well-crafted, genuinely
useful application direction with the strongest reading-specific UX in the field. I would also
mention it for design/UX. I would not put it first for Best Overall Human-Sensing App until the
live SDK path is demonstrated end to end, because that is the one claim a judge cannot verify
from this submission.
