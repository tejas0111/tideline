# Security policy

## Supported versions

Tideline is pre-1.0; only the `main` branch is supported.

## Reporting a vulnerability

Please do not open a public issue for a security or privacy problem. Use GitHub's private vulnerability reporting on this repository (Security → Report a vulnerability) or email the maintainer listed on the GitHub profile. Include steps to reproduce, the affected version/commit, and impact.

You can expect an acknowledgement within 72 hours and a fix or mitigation plan within 14 days.

## Scope notes

Tideline's threat model centers on the camera and derived signals:

- No camera video, frames, landmarks or vitals are stored or transmitted by Tideline.
- The bridge binds to localhost by default; do not expose it to a network without adding authentication.
- SDK telemetry is disabled in code; enabling it changes the privacy posture and should be treated as a security-relevant change.
