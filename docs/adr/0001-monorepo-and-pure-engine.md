# ADR 0001 - Monorepo with a pure gesture engine

- Status: accepted
- Date: 2026-12-21

## Context

The product spans a native SDK bridge, a browser UI, and gesture logic that must be trustworthy. The development environment has no camera, so the logic has to be testable without one.

## Decision

Use a pnpm workspace with `packages/signal-engine` (pure TypeScript, no DOM/camera imports), `packages/protocol` (shared frame types), `apps/bridge` (Node + SmartSpectra) and `apps/web` (React). All gesture rules live in the engine and are covered by unit tests fed with synthetic frames.

## Consequences

- Every rule (blink debounce, hysteresis, pause gating) is testable in milliseconds without hardware.
- The same engine runs on live and replay data, so the demo is not a mock.
- Slightly more ceremony than a single package; worth it for the boundary.
