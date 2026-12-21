# Progress

## Current iteration: 1

**Done**
- Phase 0: challenge brief captured at `docs/challenge-brief.md`.
- Phase 1: prior winners, competitors, SDK capability map, 10 ideas scored; Tideline chosen at 28/30 (`docs/research/`).
- Phase 2: spec, architecture (Mermaid), self-critique, visual direction (`docs/design/`, `docs/DESIGN.md`).
- Installed the `explainer-video` skill (user request) at `~/.config/opencode/skills/explainer-video`; engine repo lives at `/opt/explainer-video` (moved off the nearly-full `/data` disk).

**Next**
- Scaffold pnpm monorepo: protocol, signal-engine (test-first), bridge, web.
- Build reader UI + demo replay + calibration + keyboard fallback.
- Docs, README, repo hygiene, CI, Docker.
- Deploy live URL; produce demo video; write submission; simulate judging.

**Decisions**
- Product: **Tideline**, hands-free reader. Breath = continuous scroll, blink = select, smile = back, look-away = pause.
- Enter **Best Accessibility or Wellbeing Use** + overall.
- Real SmartSpectra SDK path in `apps/bridge`; clearly labeled replay mode for this camera-less environment.
- Privacy: telemetry off, no signal storage.

**Environment constraints**
- No camera, no Presage API key, no display in this sandbox → live signal path cannot be demonstrated here; replay shares the same frame contract.
- Disk is very tight (`/data` ~400 MB free). `node_modules` will live on the root disk via pnpm virtual store.
- GitHub token available as `tejas0111`; Railway CLI/token present; instabox can publish a public port.

**Open risks**
- Sub-10s value demo without camera → landing page autoplay preview + demo signals.
- Video voiceover: no TTS guaranteed; will use the explainer-video skill's TTS if it works, else captions + ambient bed.
