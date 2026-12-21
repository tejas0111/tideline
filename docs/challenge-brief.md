# Challenge Brief — Presage SmartSpectra SDK Challenge: Round Two

Source: <https://dev.to/challenges/presage-2026-12-09> · Official rules: <https://dev.to/page/presage-2026-12-09-contest-rules> · General rules: <https://dev.to/page/official-hackathon-rules>
Captured: 2026-12-21. Everything below is quoted or directly summarized from those pages; nothing is invented.

## One-line brief

Build a working app with the Presage SmartSpectra SDK that **responds meaningfully to real-time human signals captured through a camera** (pulse, breathing rate, HRV, expressions, blinks, talking…) in a new context: games, wellness, accessibility, security, productivity, or performance.

## Judging criteria (the only official ones)

1. **Use of underlying technology**
2. **Usability and user experience**
3. **Originality and creativity**

No weights are published. Tie-break: highest number of positive reactions on the DEV post. Judges verify SDK use by reviewing the **public code repository** and **demo video**.

## Required technologies

- **Presage SmartSpectra SDK**, integrated into a functional app.
- At least **one live Presage signal** (pulse, breathing rate, HRV, expressions, blinks, talking…).
- Platform is open: Android, iOS, Node.js/Electron, C++, .NET.
- Must genuinely use the SDK; it is the sponsor technology and is verified in code + video.

## Eligibility & team rules

- 18+ only. **No team submissions**; one individual per entry.
- One entry per participant.
- Entries must be new projects; November 2026 entries may not be reused.
- Void where prohibited; see the Official Rules for geography.
- English required for prize eligibility (non-English entries get a completion badge only).

## Deadline & format

- Entry period ends **December 27, 2026, 11:59 PM PT** (the rules text says PST; the page says PT).
- Submit by publishing a **DEV post** using the template with the **#presagechallenge** tag.
- Required elements: DEV post, **public code repository with setup instructions**, **demo video** that clearly shows the SDK integration and live signal(s), and a **Consent and Data Handling** section.
- Public hosting of the app is optional. If the app requires login, testing credentials/instructions are required.
- Optional but encouraged: an embedded agent session transcript.

## Prize categories

- **Best Overall Human-Sensing App** — 4 winners: $300 + 6 months SmartSpectra Premium + DEV++ + badge.
- **Best Game or Interactive Experience** — 3 winners, same prize.
- **Best Accessibility or Wellbeing Use** — 3 winners, same prize.
- A submission can be considered for the overall spot and both categories, but can win only once.

## Prohibited

- Diagnosis or treatment claims, medical decision-making.
- Covert or non-consensual monitoring.
- Plagiarism / uncredited prior work.

## Consent & data handling (required section)

Disclose: how camera consent is obtained; any storage, sharing, retention, deletion; **SDK telemetry**; optional AI service use. Presage telemetry defaults ON and can be disabled via `enableTelemetry: false`; it sends session summaries and readiness diagnostics (no raw video or vitals), and authenticated requests can be correlated with an account/device.

## Assumptions made where the page is ambiguous

1. **Paths**: this project's `/docs/...` means `/data/workspace/tideline/docs/...` (project-relative), not the filesystem root.
2. **Deadline**: 2026-12-27 23:59 PT; I plan for the earlier PT reading of 23:59 PST-8 as a safety margin.
3. **Live signals in this build environment**: this sandbox has no camera and no Presage API key. The app therefore ships a first-class real SDK path plus a clearly labeled replay/demo mode, and the submission states this honestly. Judges with a camera + key can run the live path from the README.
4. **Hosting**: "public hosting optional" per the rules; this submission still ships a live docs/demo URL and a public repo as required.
5. **Eligibility**: participant age/location eligibility is the user's responsibility; nothing in the build can verify it.

## Deliverables checklist for this submission

- [ ] Functional app integrating SmartSpectra (real code path) + at least one live signal
- [ ] Public code repository with setup instructions
- [ ] Demo video showing SDK integration and live signal(s)
- [ ] DEV submission post with template + #presagechallenge
- [ ] Consent & Data Handling section
- [ ] Testing instructions for judges (camera, API key, demo mode)
