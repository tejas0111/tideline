# ADR 0002 - Replay is a first-class signal source

- Status: accepted
- Date: 2026-12-21

## Context

Reviewers and CI need to exercise the same reader and gesture engine without a camera or a Presage API key.

## Decision

Model every input as a `SignalFrame` producer. The bridge can serve a deterministic replay (`source: 'replay'`) through the exact same WebSocket contract as the camera. The UI labels the source at all times (`demo signals` / `live camera`) and derives the label from the stream, not from which button was pressed.

## Consequences

- No hardware is needed to run or test the product end to end.
- The bridge identifies replay in its hello message. Recorded frames retain their original source field.
- Judges with hardware can run the live path using the README.
