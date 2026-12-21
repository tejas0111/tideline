# Contributing to Tideline

Thanks for helping. Tideline is a privacy-first assistive reading tool, so contributions are judged on two axes: does it work, and does it stay honest?

## Setup

```bash
git clone https://github.com/tejas0111/tideline.git
cd tideline
pnpm install
pnpm dev
```

The reader runs on http://localhost:5173 with demo signals. A camera and a Presage API key are optional (see the README).

## Before you open a PR

```bash
pnpm -r test
pnpm -r typecheck
pnpm --filter @tideline/web build
```

All three must pass. Add tests for behavior changes - the gesture engine is pure, so there is no excuse for untested rules.

## Ground rules

- **Never fabricate a metric, user count or testimonial.** Label synthetic data as synthetic.
- **Never put pulse or HRV in the control path.** Breath, blink, expression and presence are the control signals; cardiac values are context.
- **Privacy is architecture.** Do not add network calls, analytics, storage of signal data, or telemetry. If a feature needs data, it lives in memory for the session.
- **No medical claims.** Tideline does not diagnose or treat anything.
- Keep the demo runnable without hardware: any new signal behavior needs a replay path.
- Match the existing style: TypeScript strict, small pure functions, hand-written CSS tokens.

## Commit style

Conventional commits: `feat:`, `fix:`, `docs:`, `test:`, `chore:`.

## Reporting

Bugs: open an issue with reproduction steps and the quality/signal state.
Security: see [SECURITY.md](SECURITY.md).
