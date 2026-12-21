# ADR 0002 - Replay is a first-class signal source

- Status: accepted
- Date: 2026-12-21

## Context

Judges may not have a camera or a Presage API key, CI definitely does not, and the development sandbox has neither. A demo that fakes the UI would be dishonest and would not exercise the real code.

## Decision

Model every input as a `SignalFrame` producer. The bridge can serve a deterministic replay (`source: 'replay'`) through the exact same WebSocket contract as the camera. The UI labels the source at all times (`demo signals` / `live camera`) and derives the label from the stream, not from which button was pressed.

## Consequences

- No hardware is needed to run or test the product end to end.
- Replay can never masquerade as live: the source is in every frame and in the hello message.
- Judges with hardware can run the live path with three commands.
