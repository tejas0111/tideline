# Checkpoint 1 - after 50 iterations

A snapshot for whoever picks this up next: where the project stands, what is proven, and what is not.

## What Tideline is

A hands-free reading desk for people who cannot use a mouse or keyboard reliably. Presage SmartSpectra signals drive the page: **breath scrolls** (line-locked detents), **blink commits** (only once a dwell ring is armed by a steady breath), **smile or double-blink undoes**, **look-away pauses**. Setup is hands-free too: consent runs on a single-switch scan, calibration and every sheet use the same dwell grammar.

## Proven (in the repo, reproducible)

- 79 unit/integration tests across protocol, signal engine, bridge and web, plus 23 Playwright flows, including axe WCAG A/AA audits on nine surfaces, a 390 px mobile pass, and fake-camera runs.
- CI on GitHub Actions: install, lint (`scripts/hygiene.mjs`), typecheck, tests, build, Playwright job. Green on every pushed commit.
- A real SmartSpectra adapter (breathing + cardio + face, telemetry off, camera / file / browser-frame inputs), tested against synthetic frames.
- Privacy is structural: no storage, no network for signal data, telemetry disabled.
- Demo video (75.7 s) and social cut (59.7 s), built from the actual app.

## Not proven (honest limits)

- **No live SmartSpectra capture.** The sandbox has no camera and no API key. Every shown signal is the labeled demo replay. This needs the user's webcam + key, or a recorded session fed to `TIDE_REPLAY`.
- **No testing with motor-impaired readers.** The accessibility case is argued and machine-audited, not user-validated.
- Camera mode only runs locally (bridge on localhost); the hosted site is demo-only.

## Where things live

- Repo: https://github.com/tejas0111/tideline - live demo: https://4173-agrij76ilu7td2ow75y7y46w24.instabox.tech
- `docs/PROGRESS.md` - every iteration, with judge scores
- `docs/submission-draft.md` - the DEV post, intentionally unpublished
- `docs/scorecard.md` - reconciled scores across judge rounds

## Judge medians across rounds

| Criterion | Median range | Current reconciled |
| --- | --- | --- |
| Use of technology | 7 - 8 | 7.5 (blocked on hardware) |
| Usability and UX | 6 - 8 | 9 |
| Originality | 7 - 8 | 9 |

Consistent ranking: top third or top of field, accessibility-category front-runner. The two recurring objections are the live capture and target-user testing - both outside the sandbox.

## Next targets

1. Live SmartSpectra evidence (needs the user).
2. User testing with the actual audience (needs the user).
3. Keep the demo and docs current with each change; keep the judge loop running.
