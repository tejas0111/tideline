# Changelog

All notable changes to Tideline are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and this project adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.1.0] - 2026-12-21

### Added
- Hands-free reader: breath-driven line-locked scrolling, blink selection, double-blink/smile back, long-blink pause, look-away pause.
- Per-session calibration (breath range, blink duration) with auto-range fallback.
- Focus ladder with hysteresis and a 450 ms arming window.
- Real SmartSpectra Node SDK adapter (breathing, cardio and face metrics, telemetry disabled) plus a labeled deterministic demo source.
- WebSocket signal bridge with health endpoint and replay fallback.
- Consent screen, privacy page, settings, and "read your own text" sheet.
- Landing page with a live reader preview, docs site, and keyboard fallback.
- Unit tests for the gesture engine, bridge mapping and bridge stream; Playwright end-to-end tests for the reader flow.
