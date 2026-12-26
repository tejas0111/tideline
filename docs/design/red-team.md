# Tideline: early design review

These notes evaluate an earlier prototype. See the [current gesture reference](../reference.md#gestures) for shipped behavior, including opt-in undo.

**Stance.** I am judging this the way I actually would: entry ~#37 of 52, three tabs open, one 90-second video per entry, scored on *use of technology*, *usability/UX*, *originality*. I have already seen six breath games and four blink toys today. I am not reading your docs before I watch the video. This review is written to be useful, not kind.

**The honest strengths first, so the hits land where they should:**

- The control thesis is real: breath = continuous, blink = commit, expression = undo. That is a coherent interaction grammar, not a feature list.
- Privacy is architectural (`enableTelemetry: false`, settings-only persistence, no signal storage). That is table stakes in this round, but it is done properly.
- The engine is pure and testable; the bridge is a genuine SDK adapter, not a stub. Engineers will notice.
- The editorial identity (paper, ink, one water color, Fraunces/Newsreader) is distinctive in a field of dark dashboards.

None of that is what the judge experiences.

---

## 1. The five strongest reasons Tideline loses or is forgotten

### Reason 1: The judge never sees the SDK touch a human being

**The attack.** The required demo video is the only place a tired judge verifies "the SDK is load-bearing," and the submitted footage uses replay. What the judge will actually see is a web page scrolling on a perfect 5.2-second synthetic breath cycle (`packages/signal-engine/src/demo.ts`), a HUD reading a suspiciously tidy 14/min and 68 bpm, and a badge that says "demo signals." A skeptical judge who knows SmartSpectra knows real chest traces are noisy, drift, and stall. A perfectly periodic breath ribbon reads as *animation*, not *measurement*. The repo may contain `apps/bridge/src/sources/smartspectra.ts`, but judges skim repos; they watch videos. This single gap can cap the technology score at 2/5 no matter how good the interaction is.

**The flip (buildable before the deadline).**
1. **Record real SDK output, not just replay.** The SDK supports a video-file source (`useFile`). With a key, feed a 60-second clip of a person breathing through the real bridge and capture the actual `SignalFrame` stream and bridge log. If a key is impossible, borrow any laptop with a webcam for twenty minutes and record one live session. A single real capture is worth more than every doc in `docs/`.
2. **Structure the video as proof, then product.** First 15 seconds: split screen, webcam inset, the raw chest/abdomen trace drawn live, the validation status flipping to "no face" when the person leans out, and the page reacting. Burn the repo path and commit hash on screen next to it.
3. **Show one negative case.** Lean out of frame mid-scroll; the page stops and the HUD says it can't see you. Nothing fakes that.
4. **Never mix live and replay without a persistent on-screen label.** One ambiguous frame and the judge assumes the worst.

### Reason 2: The breath mapping fights the task it is meant to serve

**The attack.** Reading wants *stillness and predictability*; the current engine gives *proportional velocity from exhale depth* (`engine.ts`: `depth = 1 - level` on exhale, `target = depth * sensitivity`). Consequences: you cannot scroll slowly while breathing deeply, you cannot scroll fast without emptying your lungs hard, and at the top of each inhale, `depth > 0.65` drives the page *backwards* (`rewind = 0.35`) exactly when you are recovering. Continuous pixel scrolling under the eyes mid-sentence forces saccade chasing, which is fatiguing and can be nauseating. A judge with a camera will try it for thirty seconds, feel motion discomfort, and stop. The self-critique's claim that the breath is "genuinely analog" is true mathematically and irrelevant experientially: analog does not mean *legible* or *comfortable*.

**The flip (concrete).**
1. **Replace velocity-throttle with breath gears.** Map exhale depth to three hysteresis-separated gears (cruise / brisk / skim), shown as three pips, persisting through the breath. Inhale brakes. Holding at the bottom of the exhale stops. Gears are learnable in one session; a continuous velocity curve is not.
2. **Anchor to lines, not pixels.** Advance the highlighted reading line; the page never moves text under an unread line. This is the single biggest usability upgrade available and it is very demoable.
3. **Magnetic target stop.** When a link enters the focus band, decelerate into a snap (spring toward the target's line) instead of scrolling past it. This turns "aiming with breath" into "the page wants to stop where you want to stop," which is both usable and a visible wow.
4. **Keep the keyboard simulation** (arrow keys drive the same engine) and advertise it: a judge can *feel* the scroll dynamics in ten seconds without a camera. That is how you survive having no camera.

### Reason 3: Blinks fire when the reader does not mean them

**The attack.** Humans blink 15-20 times a minute while reading. The focus ladder keeps a target focused whenever one is in the band, and a single blink commits after a 500 ms delay (`singleBlinkDelayMs`). In other words, the app is armed almost continuously against an involuntary reflex. The gesture vocabulary is also overloaded and conflicting: double blink = back, smile = back, long blink = pause, look-away = pause. There is no cancel. For the audience this app claims (people who cannot use hands), accidental activation is *the* failure they cannot afford; a judge will think "this would open links I didn't want" within twenty seconds of watching.

**The flip.**
1. **Arm, then fire.** A target must hold focus for a dwell (700-900 ms) with a visible ring before blink becomes a commit. Blink while unarmed does nothing. This is standard switch-access discipline and its absence is glaring to anyone who knows the field.
2. **Cut the gesture soup.** Single blink = select when armed. Smile = back. Look away = pause/cancel. Delete double-blink and long-blink mappings from the user-facing vocabulary.
3. **Demo the negative.** Twenty seconds of reading with targets on screen and nothing firing, then one deliberate blink that opens the link. That clip does more for trust than any privacy paragraph.

### Reason 4: There is no user, only a persona

**The attack.** Every accessibility entry this round says "millions of people." No judge believes it without a person. The spec's target user is a composite who never appears; there is no test with anyone with limited hand mobility, no clinician, no caregiver, no quote, no moment of someone actually being helped. The secondary persona ("clinicians and carers") is decoration. Meanwhile the app only reads bundled articles (there is no paste-your-own-text yet, despite the spec listing it), so the judge cannot even try it on their own words. The result is a beautifully argued fiction about an audience that is politely gestured at.

**The flip.**
1. **One real session, ten minutes, with consent.** Anyone who can't use their hands normally for ten minutes counts: a broken arm in a sling, RSI, an elderly relative with tremor, ideally someone with a motor disability. Record it. Use one sentence they actually said. If they hated it, that is data; fix the top complaint and say so in the post.
2. **Ship paste-your-own-text.** Judges testing with their own text is the difference between a demo and a tool. It is small to build and it is already in your scope.
3. **Measure one first task.** "Cold start to opening a second article, no hands: 43 seconds." Numbers are credible; adjectives are not.
4. **Cut the secondary persona** unless a clinician actually talks to you.

### Reason 5: It is déjà vu, and a scrolling page is the flattest thing in a field of dragons

**The attack.** Round One already crowned **Breathmarks**, a breath/pulse/blink reading desk. Round Two already has **Hushkey** and **Blink Fog** blink accessibility toys. The curator has publicly asked for blink-to-click accessibility, which helps positioning but also means the field will be crowded with exactly that. To a tired judge, Tideline risks reading as "Breathmarks, but scrolling." The differentiators (analog continuous control, calibration, fused signals, safety gating) are invisible in a screenshot; what is visible is text moving slowly. Paper planes and dragons are *felt* instantly. "Tideline" is also a pretty name that does not say reader; without "hands-free reader" next to it, it could be a surf app or a wellness zine.

**The flip.**
1. **Sharpen the wedge to precision + safety, not "hands-free."** "The page follows your breath, and nothing clicks by accident." That is a claim no game and no blink toy can make, and it is provable in ten seconds (magnetic stop + armed dwell + negative blink test).
2. **Title the DEV post literally:** "Tideline: a hands-free reader where breath moves the page and a blink means it." Do not make a tired judge decode a metaphor.
3. **Read something long and real in the video.** Not the 3-minute bundled essay: a full DEV post, scrolled in one continuous exhale, with the progress line. Length is the point of a reader.
4. **Make calibration a 5-second beat with visible before/after:** shallow breather vs deep breather normalized to the same page speed. That is technical depth you can *see*, which almost no game has.
5. **Fight for reactions deliberately** (the tie-break): post a 15-second GIF of the unbroken take, not the landing page. Accessibility folks on DEV will amplify a tool that respects them; nobody amplifies a hero section.

---

## 2. Copy and design review (what is generic, what to cut)

I have seen all of these shapes before. Judge count in parentheses = how many entries today I'd guess share the shape.

| Thing | Why it reads as slop | Action |
| --- | --- | --- |
| Six-section landing page (hero, why, steps, signals, privacy band, video, closing) | Every submission has a marketing site; judges do not read them. (high) | **Cut to hero + working preview + two proof points.** The reader should be one click from the fold. |
| "A quiet instrument for the body", "Sit back. Breathe. Read." | Agency-deck voice; pretty, unfalsifiable, says nothing about what the product does. (high) | Keep at most one line. Everywhere else, say what it does: "Breath scrolls. Blink opens. Optional smile undo." |
| Pulse / HRV in the HUD ("shown for context, never decides") | Decorative biometrics signal "we had data and made a dashboard." It also weakens the load-bearing-SDK claim by showing ornamental vitals. (high) | **Cut from the HUD**, or make it decide something real (a genuine fatigue/pace nudge). |
| In-app docs site (tutorial, reference, concepts, getting-started) | Judges will not read four docs pages inside your app. This is scope cosplay. (medium) | **Cut to one page**: "run it live in 3 commands" + privacy. README carries the rest. |
| Settings sheet beyond the essentials | Another surface to build, test and explain. (medium) | Keep text size, invert, sensitivity. Cut the rest. |
| "Clinicians and carers" secondary persona | Unvalidated audience padding. (medium) | Cut unless a real clinician is involved. |
| The five-signal strip and the five-signal list | It says "look how many signals" while one moves the page. (medium) | Compress into the HUD or the demo; not both a hero strip and a section. |
| Long calibration with blink and smile steps | 20 seconds of dead air in a 90-second video; blink/smile can auto-range. (medium) | Breath-only calibration, ~8 s, then auto-range face events. |
| Continuous pixel scroll | Feels like a teleprompter having a panic attack. | Replace with line-locked advance (see Reason 2). |
| The Tideline waterline, as currently rendered | It is the signature in the docs and a thin strip in the HUD in the screenshots. Under-delivered metaphor. (low) | **Either make it the page** (the line is breath *and* progress, full width, the focus target sits in its calm band) **or cut it.** Do not ship a signature element at 20%. |

**Keep, do not cut:** keyboard fallback, reduced motion, 44px targets, high contrast, the consent screen, the privacy page, the honest "demo signals" labelling. Those are real accessibility, not slop.

---

## 3. The one wow moment the demo must have

**The wow, stated precisely:** an unbroken 12-second take, hands visibly empty (behind the head or off-screen), where the reader exhales once and the whole article glides; the page decelerates and stops *dead* on a link; a dwell ring closes; one blink opens it; then they look away and everything freezes mid-word, and when they look back it resumes at the exact same line.

That image contains all four proofs a judge needs in one shot: hands-free, continuous, precise, intentional, plus a "state actually persists" tell that no fake can produce. It is also the only moment where Tideline looks unlike every other entry.

**Does the current design have it?** **No.** It has the ingredients (breath scroll, focus ring, blink select, look-away pause) but not the beat: the mapping is velocity-throttle (no dead stop), blink is unarmed (so the negative half is impossible to show honestly), there is no dwell ring, there is no live signal to prove anything, and the video plan is a walkthrough rather than one designed moment. The closest thing in the current plan is the "aha" paragraph in the spec, which is a sentence, not a shot.

**Minimum build to get the wow:** magnetic target stop + dwell arming + one real (or real-SDK-file) capture + an editing decision to open with the take cold, no title, no talking head.

---

## 4. Originality: can it beat a polished breath game?

Honest answer: **on felt originality in 90 seconds, a polished breath game will usually win; on mechanism, Tideline is more original; on usefulness, Tideline wins clearly.** A dragon is an instant metaphor. A page that follows your breath is a magic trick with no rabbit: the judge has to understand *how* it stopped on the link to be impressed. That means Tideline's originality is expensive to demonstrate and easy to lose. It edges a breath game only if the demo makes the control look uncanny: stopping exactly, refusing accidental clicks, resuming exactly. If the video merely shows text scrolling, it is "useful" and forgettable, and the tie-break (DEV reactions) will go to the dragons.

Also be honest about the genre: hands-free reading is an established form (Breathmarks won last round; eye-gaze readers exist commercially). Tideline's novelty is the *interaction system* - continuous analog breath with discrete commits and expression undo, calibrated and gated - not the app category. Argue the mechanism, not the category.

---

## 5. Scorecard (as planned, vs after the fixes above)

| Criterion | As currently planned | If reasons 1-3 are fixed |
| --- | --- | --- |
| Use of underlying technology | 2/5 - video shows replay; AUX vitals ornamental | 4/5 - real capture, fused signals, visible gating, calibration |
| Usability and UX | 3/5 - beautiful, but throttle mapping and unarmed blinks will fail on contact | 4/5 - line-locked, dwell-armed, magnetic stop, negative-case proof |
| Originality and creativity | 3/5 - good grammar, familiar genre | 4/5 - only if the control looks impossible-but-easy |
| Memorability | 2/5 - a scrolling page among dragons | 4/5 - the unbroken take is the entry's image |

---

## 6. The 90-second storyboard (if you change nothing else)

- **0:00-0:12** Cold open, no title. Hands visible and empty. One exhale: page glides, stops on a link, ring closes, blink, article opens. Look away: freeze mid-word. Look back: resume at the same line.
- **0:12-0:18** "Tideline. A hands-free reader. Breath moves the page. A blink means it."
- **0:18-0:33** Proof block: webcam inset, raw chest waveform, validation status flipping when the face leaves, repo file + commit hash on screen.
- **0:33-0:45** Calibration: shallow vs deep breather normalized to the same speed. "It learns your range."
- **0:45-1:00** Safety: reading with targets visible and nothing firing; one deliberate blink commits; with undo enabled, a smile returns exactly where you left.
- **1:00-1:10** One real user, one real sentence (their words, not yours).
- **1:10-1:20** Long article, one breath, progress line to the end. No hands.
- **1:20-1:30** End card: "No hardware. No account. Nothing leaves the laptop." Plus the repo and live demo URL.

---

## 7. If I had one week: build order

1. One real capture (webcam session or SDK file mode) + the 12-second unbroken take. Nothing else matters if this fails.
2. Magnetic stop + dwell-armed blink + gesture simplification.
3. Breath gears + line-locked advance.
4. Paste-your-own-text.
5. Cut everything in §2. Then record the video, then write the post, then sleep.
