# Getting started

Tideline is a hands-free reading desk. Your breath scrolls the page, a blink opens the focused link, and a smile goes back. It runs on your laptop, uses the SmartSpectra SDK for the signals, and stores nothing.

## What you need

- Node.js 20 or newer, and pnpm 9+.
- A browser (Chrome, Edge, Firefox or Safari).
- Optional, for live camera mode: a webcam, a Presage API key, and the `@smartspectra/node-sdk` package.

Demo mode needs none of the optional pieces - no camera, no key, no network.

## Run it locally

```bash
git clone https://github.com/tejas0111/tideline.git
cd tideline
pnpm install
pnpm dev
```

Open <http://localhost:5173>. The bridge starts on <http://localhost:8787> and serves labeled demo signals until a camera session is configured.

## Live camera mode

1. Create a key at [physiology.presagetech.com](https://physiology.presagetech.com).
2. Install the SDK in the bridge workspace (it ships a native runtime per platform):

   ```bash
   pnpm add @smartspectra/node-sdk --filter @tideline/bridge
   ```

3. Export the key and start:

   ```bash
   export SMARTSPECTRA_API_KEY="your-key"
   pnpm dev
   ```

4. Open the reader, tick the consent box, and choose **Use my camera**. The browser asks for camera permission; frames are sent over localhost to the bridge and pushed into SmartSpectra's custom-input API (`useCustomInput()` + `sendFrame`). Nothing is stored.

If you prefer the bridge to own the camera instead of the browser, set `TIDE_SOURCE=camera` - the SDK then opens the camera directly and no browser permission is involved.

The bridge requests breathing, cardio and face metrics, and sets `enableTelemetry: false`. If no key is present it falls back to demo signals and says so in the UI.

## Without a camera

Choose **Try with demo signals** on the consent screen. The replay is deterministic synthetic data, labeled `demo signals` everywhere, and it drives the same gesture engine as a live session.

## Keyboard fallback

| Key | Action |
| --- | --- |
| Arrow down / up | Simulate exhale / inhale (scroll) |
| Space | Blink (open the focused target) |
| B / F | Back / forward |
| D | Signal detail |
| S | Smile (back) |
| P | Pause / resume |
| Esc | End the session |

## Common problems

- **"No camera bridge on this machine"** - the bridge is not running on port 8787, or you opened the app from another host. Start `pnpm dev` or use demo signals.
- **The page does not move** - check the quality hint. Backlight, a too-dark room, or sitting outside the frame all stop the signal. Tideline stops rather than guesses.
- **Blink opens the wrong thing** - the ring shows what will be opened. Wait for the ring to reach the link you want; blink only when it is there.
- **Too fast or too slow** - Settings → Breath sensitivity.
