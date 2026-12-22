# Gesture engine evaluation

**Method:** nine scripted synthetic streams at 30 Hz, fed through the real `TideEngine` with a fixed calibration (`0..1000` breath range). No user data is involved. The harness lives in `packages/signal-engine/eval/harness.ts`; the invariants are asserted in `test/eval.test.ts` and run in CI.

**Metrics:** `net scroll` is the integral of scroll velocity over time (signal-seconds of forward motion, negative = rewind); `peak` / `min` are the extremes; blinks are counted by classification; pauses/resumes come from the presence gate.

| Scenario | s | net scroll | peak | min | blinks (1/2/long) | pauses | resumes |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Steady reading breath, no blinks | 12.0 | 2.9 | 0.896 | 0 | 0/0/0 | 0 | 0 |
| Shallow exhale (0.6 → 0.3) | 6.0 | 2.808 | 0.698 | 0 | 0/0/0 | 0 | 0 |
| Deep exhale (0.9 → 0.15) | 6.0 | 2.688 | 0.849 | 0 | 0/0/0 | 0 | 0 |
| Look away for 2 s | 10.0 | 2.688 | 0.896 | 0 | 0/0/0 | 1 | 1 |
| Poor light while blinking | 8.0 | 0.757 | 0.624 | 0 | 0/0/0 | 0 | 0 |
| Talking for 3 s | 8.0 | 0.821 | 0.624 | 0 | 0/0/0 | 0 | 0 |
| Two blinks 250 ms apart (settled breath) | 6.0 | 0 | 0 | 0 | 0/1/0 | 0 | 0 |
| Normal inhale (no rewind) | 4.0 | 0 | 0 | 0 | 0/0/0 | 0 | 0 |
| Held full inhale (deliberate rewind) | 5.0 | -1.049 | 0.35 | -0.35 | 0/0/0 | 0 | 0 |

## What it demonstrates

- A deep exhale peaks at **0.849** vs **0.698** for a shallow one - depth really changes speed.
- A 2 s look-away produces exactly **one pause and one resume**, and motion is zero while away.
- A blink during poor light produces **no blink event** - the gate refuses rather than guesses.
- Two blinks 250 ms apart produce **one double, zero singles** - the classification does not double-fire.
- A normal inhale never rewinds (min 0); a **held** full inhale does (min -0.35).
- Talking cuts net motion by ~72% against steady reading.

## What it does not prove

It models the decision rules, not the sensor: no camera noise, no anatomy variation, no fatigue, no real user. It cannot compensate for the missing live capture in this environment. It is evidence that the engine behaves as specified - not that a person with limited hand mobility will find it comfortable. That needs a user study.

## Coverage

`pnpm --filter @tideline/signal-engine coverage` (v8), snapshot at the time of writing:

| File | Statements | Branches | Functions |
| --- | --- | --- | --- |
| All files | 97.46 | 93.46 | 96.15 |
| engine.ts | 96.76 | 93.45 | 92.30 |
| dwell.ts | 100 | 100 | 100 |
| focus.ts | 100 | 86.66 | 100 |
| session.ts | 96.42 | 95 | 100 |
| demo.ts | 100 | 90.90 | 100 |
| types.ts | 100 | 100 | 100 |

The command is the source of truth; these numbers move with every commit.
