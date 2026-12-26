# Real-session fixture

`real-session.jsonl` is a real SmartSpectra SDK capture, replayed by the reader with
`TIDE_REPLAY=docs/demo/real-session.jsonl`.

- **Source clip:** subject 1024, `1024_FullHDwebcam_before.avi`, from the MCD-rPPG dataset
  (Egorov et al., ACM Multimedia 2025), https://huggingface.co/datasets/kyegorov/mcd_rppg,
  licensed **CC BY 4.0**. The clip was resized to 960 px wide, trimmed to 35 s and re-encoded
  to H.264/MP4 (24 fps); the video itself is not redistributed here.
- **How it was processed:** 26 Dec 2026, `SMARTSPECTRA_VIDEO=... TIDE_SOURCE=camera TIDE_RECORD=...`
  through `@smartspectra/node-sdk` 3.5.0 (`useFile`, `enableTelemetry: false`), on a headless
  Linux VM with `mesa-vulkan-drivers` installed.
- **What was recorded:** 863 `SignalFrame`s over 28.7 s - the derived signals only (breath level,
  blink flag, expression label, pulse, quality), no video or imagery.
- **Measured:** face present in 863/863 frames; chest trace in 761/863; 21 blink onsets;
  13 smile onsets; breathing rate median 19.8 /min (14 packets); pulse median 58.2 bpm
  (20 packets); SDK validation "Ready" for the first 120 frames (4.0 s), then
  "Frame rate is low - close other apps" for the rest on this VM.
