# Getting started

Tideline is a hands-free reading desk. Exhale to scroll, blink to open an armed link and look away to pause. Smile and double-blink undo are optional and off by default.

## What you need

- Node.js 22 and pnpm 12.15.0 match CI.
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
   pnpm add @smartspectra/node-sdk@^3.5.0 --filter @tideline/bridge
   ```

3. Export the key and start:

   ```bash
   pnpm --filter @tideline/bridge check:sdk
   export SMARTSPECTRA_API_KEY="your-key"
   pnpm dev
   ```

4. Open the reader, tick the consent box, and choose **Use my camera**. The browser asks for camera permission; frames are sent over localhost to the bridge and pushed into SmartSpectra's custom-input API (`useCustomInput()` + `sendFrame`). Camera frames are not saved.

Leave `TIDE_SOURCE` unset for browser capture. `TIDE_SOURCE=camera` is for native bridge clients; the reader still requests browser permission in live mode.

### Using the hosted page with your camera

The published site (https://tejas0111.github.io/tideline) can use your camera too, without running
the web dev server. Start only the bridge on your machine with your key:

```bash
export SMARTSPECTRA_API_KEY="your-key"
pnpm --filter @tideline/bridge start
```

Then open the hosted reader, tick the consent box and choose **Use my camera**. The page connects to
`ws://localhost:8787` on your computer (browsers treat localhost as trustworthy from an HTTPS page),
streams your camera frames only to that local bridge, and the SDK returns the signals to the page.
Chrome may ask to allow this site to access devices on your local network the first time - allow it
for that prompt. If no bridge is running, the reader tells you and demo signals stay one click away.

You still need the SDK installed once in the repo (`pnpm add @smartspectra/node-sdk --filter
@tideline/bridge`) and the repo cloned for the bridge; only the bridge runs - the web UI is the hosted
page. Verified 26 Dec 2026 on Chromium 154: the hosted page reached the local bridge, streamed the
camera into the SDK and showed live calibration values.

### Using the hosted page from a phone (bridge on another machine)

A phone cannot reach `localhost` on your computer, so name the bridge in the link:

```
https://tejas0111.github.io/tideline/?bridge=wss://your-bridge-host#/read
```

`?bridge=` accepts `wss://...`, `https://...` (turned into `wss://`) or `ws://host:8787`; `/signals`
is appended when missing. The bridge must be reachable from the phone (publish its port, or use a
machine on the same network) and must allow the page origin. Frames from a remote bridge are sent
at a lower capture rate (6 fps, 400 px wide) to keep mobile upload small. Camera frames then leave
the phone for that bridge - only use a bridge you trust.

### One link: the bridge serves the app itself (works behind a private tunnel)

If the web app has been built (`pnpm --filter @tideline/web build`), the bridge serves it on the
same origin as the signal socket, with a `tideline-bridge` meta tag that switches the page to an
HTTP transport: **SSE** for signal frames and **POST** for camera frames. That matters behind a
private tunnel, where WebSocket upgrades are refused but HTTP with the tunnel cookie works.

```bash
pnpm --filter @tideline/web build
SMARTSPECTRA_API_KEY=... pnpm --filter @tideline/bridge start   # http://localhost:8787 serves the app
instabox-port publish 8787 --private                            # token link, cookie-authenticated
```

Open the printed token link (add `#/read`), tick consent and choose **Use my camera** - no web dev
server and no `?bridge=` needed. Verified 26 Dec 2026 on a phone-sized viewport: the page, the SSE
frames and the camera uploads all ran over the private link and SmartSpectra processed the frames.

The bridge requests breathing, cardio and face metrics, and sets `enableTelemetry: false`. If no key is present it falls back to demo signals and says so in the UI.

## Without a camera

Choose **Try with demo signals** on the consent screen. Calibration runs on the demo stream - the steps follow its measured breath phases and blinks, exactly as they follow a camera - or press **Skip calibration**. The replay is deterministic synthetic data, labeled `demo signals` everywhere, and it drives the same gesture engine as a live session.

## Keyboard fallback

| Key | Action |
| --- | --- |
| Arrow down / up | Simulate exhale / inhale (scroll) |
| Space | Blink (open the focused target) |
| B / F | Back / forward |
| D | Signal detail |
| S | Back (simulated smile, even with gesture undo off) |
| P | Pause / resume |
| Esc | Show session recap |

## Common problems

- **"No camera bridge on this machine"** - the bridge is not running on port 8787, or you opened the app from another host. Start `pnpm dev` or use demo signals.
- **The page does not move** - check the quality hint. Backlight, a too-dark room, or sitting outside the frame all stop the signal. Tideline stops rather than guesses.
- **Blink opens the wrong thing** - the ring shows what will be opened. Wait for the ring to reach the link you want; blink only when the ring is armed.
- **Too fast or too slow** - Settings → Breath sensitivity.
