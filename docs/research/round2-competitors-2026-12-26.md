# Round Two field review - 26 Dec 2026

Snapshot of the public entries under `#presagechallenge` (DEV pages 1-6, ~90 posts; several later
pages not reviewed). Checked directly on DEV. Purpose: what the strongest competitors do, and what
Tideline must do to beat them.

## What the field looks like

- Most entries are breath or pulse toys and games (submarine, fishing, glider, piano, synthwave runner,
  horror game, birthday candles). Many are one-signal demos with a short post.
- The accessibility category is the competitive one. Five entries are close neighbours:

| Entry | What it does | Evidence it shows | Strengths | Gap we can exploit |
| --- | --- | --- | --- | --- |
| **Hands-Free Page Turner** (shanye, 22 Dec) | Auto-scroll reader; double-blink next page, held smile pause, breathing rate climbs → scroll eases to 0.4×; recipe / sheet music / teleprompter texts | **Real SDK run on a 55 s consented recording of the author via `useFile()`**: 505 breathing, 1,292 blink, 1,030 expression, 262 cardio packets; 24 blinks → 4 pairs → 4 page turns, 0 false; smile peak 99.7; breathing 10.7–13.4/min; pulse 62–80. Notes the Vulkan (`mesa-vulkan-drivers`) lesson | Real measured numbers, honest file-input disclosure, adaptive slow-down idea | Simpler interaction: page turns, no line-locked scroll, no calibration, no dwell ring, no hands-free setup, no keyboard fallback, no axe tests |
| **BlinkPhrase** (spinodehong, 25 Dec) | Electron phrase board; double blink next, long eye closure back, held smile speaks a phrase (EN/ZH) | **Real SDK run on a public CC BY 4.0 clip (MCD-rPPG, 90 s) via `useCustomInput()`/`sendFrame()`**: 2,528 metric events, 2,446 expression, 2,477 landmarks; 7 long closures + 2 double blinks drove the board; smile unverified on the clip; 11/11 unit tests; 117 s demo | Real SDK evidence without a webcam; clear disclosure; landmarks for eye closure | Not a reader; smile-to-speak not demonstrated; no automated accessibility audits |
| **Placekeeper** (thanh_tng_bi, 23 Dec) | Live captions hold your place while you look down and write; head pose from face landmarks | **Real webcam on the author**: 20/20 look-down/look-back changes, median delay 1.6 s / 1.3 s; "what went wrong first" with four real bugs (0/20, 14-minute paused camera, demos, lighting); Atkinson Hyperlegible | The best "measured + honest engineering" story in the field | Needs Electron; single feature; no calibration/dwell/hands-free menus |
| **BlinkRest** (kentsmallt, 24 Dec) | Electron eye-strain guard; 20-20-20 overlay, double-blink dismiss, composure reset; all three bundles | 10 tests incl. protobuf encode/decode round-trips; 45 s demo | Good breadth of bundles and tests | Wellbeing utility, not reading; demo uses sample replay |
| **Talk to Me / Face to Talk** (anudeep_bonagiri) | Mac dictation that types only when you face the screen and talk; head landmarks + talking flag | **Real takes**: 9/9, 12/12, 10/10 holds; "the bug that nearly ended this" (border before SDK to recover landmarks); 13 reactions - the most of any entry seen | Strong hook, human story, measured table, real bug story | Mac-only dictation helper; not accessibility-first |

Other notable: QuietCue (script advances on your pause), PulseCadence (WCAG AAA breathing game),
Quiet Lectern, SignalBench, Unreliable Narrator.

## What the winners will have

Across the strong entries the judges can check three things:

1. **A real SmartSpectra run with numbers.** The best accessibility entries all show packet
   counts, gesture counts and measured rates from the SDK - either from a webcam or from a
   consented video fed through `useFile()` / `useCustomInput()`. Tideline cannot show this yet.
2. **A "what went wrong" engineering story.** Real bugs, measured, fixed, re-measured.
3. **A clear, honest scope with limitations.** Who it is for, what is not proven, what is not medical.

## Where Tideline already wins

- Deeper interaction design: line-locked breath detents, breath-aware dwell ring that arms and
  latches, inhale drain, held-inhale rewind, calibration mapped to the person, step mode,
  dwell-only commit for people who cannot blink reliably.
- Hands-free end to end: single-switch consent scan, breath-scanned settings and signal sheets,
  breath-scanned pause menu, keyboard fallback for every gesture.
- Engineering evidence: 86 unit/integration tests, 23 Playwright flows, 9 axe WCAG A/AA surfaces,
  CI + Pages deploy, local-first privacy, no storage, telemetry off.
- Product completeness: landing, docs, privacy, session tide chart, signal decision chain,
  printable chart download, mobile layout.

## Gaps and the plan

| Gap | Fix | Owner |
| --- | --- | --- |
| No real SDK run or numbers | Capture a real session: `SMARTSPECTRA_API_KEY=... SMARTSPECTRA_VIDEO=clip.mp4 TIDE_SOURCE=camera TIDE_RECORD=session.jsonl pnpm --filter @tideline/bridge start`; the bridge now prints a measured capture summary on close. A free key from physiology.presagetech.com is the only missing input. Use a consented public clip (e.g. MCD-rPPG, CC BY 4.0) or a recording of the author. | User provides key (or recording); then us |
| Post lacks the engineering story | Add "What went wrong while building it" with the measured bugs below | Done in draft |
| Post does not state what is measured vs not | Add a short "What is verified" list and keep the replay disclosure prominent | Done in draft |
| Demo video shows replay | Once a real session JSONL exists, replay it through `TIDE_REPLAY` and re-capture the video | After key |

## Real bugs worth describing in the post (all measured in this repo)

1. **The demo could never arm the ring.** Probe over 40 s of the demo stream found only 2.1 s where
   the page was both still and not inhaling; the ring peaked at 0.22 and blink-to-open never fired.
   Fix: motion threshold 0.12 → 0.35 and an armed latch that holds until the blink, a focus change
   or a lost signal. New e2e proves the ring arms in demo mode.
2. **A dropped breath trace created an exhale.** When both traces were missing the engine
   re-normalized the already-normalized last level, collapsing it to 0 and fabricating an exhale.
   Fix: hold the last level; unit test with a dropped trace.
3. **Dwell-only code closed its own Settings sheet.** The open sheet exposed only Close as a dwell
   target, so a dwell-only user landed on it and the sheet closed. Fix: sheets are breath-scanned
   end to end - exhale moves, steady breath arms, blink commits, control scrolls into view; the
   typing sheet is excluded.
4. **A sheet blink could act twice and the article kept scrolling behind sheets.** Fix: 250 ms
   minimum exhale, 2.5 s post-commit cooldown, blink suppression after a sheet commit, and the
   article neither scrolls nor commits while a sheet is open.


## Update - 26 Dec 22:40 UTC

The field kept moving. Newest direct rival: **GazeCadence** (adminnull0, 26 Dec) - a loopback Node
reading workspace with hands-free **double-blink chapter turns**, adaptive line spacing (1.65x to
1.95x), a 20-20-20 rest cue, all three bundles behind `ValidationCode.kOk` + per-metric stable
gating, a 70 s "100% live webcam" YouTube walkthrough, 7/7 unit tests, WCAG 2.2 AA/Playwright QA
claims, Apache-2.0. Its post names one real finding we shared: reading only the last sample of
`face.blinking` misses quick blinks inside a packet - we fixed our `mapBytes`/`mapMetrics` mapping
the same way (any detected sample in the packet counts). GazeCadence is a page-turn reader with a
strain-comfort angle; Tideline is deeper on the reading interaction (line-locked breath detents,
breath-aware dwell latch, calibration measured from your breath and blinks, dwell-only commit,
hands-free setup everywhere, keyboard fallback, 99 unit tests, 23 Playwright flows, 9 axe surfaces).

Other 26 Dec entries: StudyGuard (eye-strain companion, 5 reactions), a vitals monitor (8 reactions,
4 comments - the most-engaged post on the tag), Night Desk, BreathCraft ocean cove, BREATHWEAVE,
PulseDrift, Midnight Freeze. Most are games or single-purpose toys.

**What still separates Tideline from the top:** a live-camera walkthrough video. GazeCadence,
Hands-Free Page Turner, BlinkPhrase and Placekeeper all show their own webcam or a recorded clip.
Tideline has real SDK numbers from a recorded clip and a live bridge that now works on a phone via
a private link, but its 64 s public video is still the labelled demo replay.
