# ADR 0003 - Line-locked scrolling

- Status: accepted
- Date: 2026-12-21

## Context

Mapping breath velocity directly to pixels per second produces a continuous, queasy drift and makes it hard to stop exactly where you meant to. Reading is a line-oriented task.

## Decision

Accumulate breath velocity into a fractional line counter. Each full line advances a target scroll offset by the article's measured line height; the DOM eases toward that target with an exponential curve (110 ms). A manual scroll (wheel, scrollbar, touch) resyncs the target. Pausing freezes the target.

## Consequences

- The page moves in readable detents, like a well-damped dial, and stops dead when the breath stops.
- Speed still follows breath depth (lines per second), so the signal stays analog.
- Line height must be measured per article (it changes with text size).
