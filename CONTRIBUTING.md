# Contributing to Tideline

Use Node.js 22 (`.nvmrc`) and pnpm 12.15.0 to match CI. From your clone:

```sh
pnpm install
pnpm dev
```

Open <http://localhost:5173>, choose **Open the reader**, then **Try with demo signals**. The demo needs no camera or key. For hardware testing, follow [Live camera mode](README.md#live-camera-mode).

## Checks

```sh
pnpm lint
pnpm -r typecheck
pnpm -r test
pnpm --filter @tideline/web build
pnpm --filter @tideline/web exec playwright install chromium
pnpm e2e
```

Install Chromium once per Playwright version. On Linux, add `--with-deps` to the install command if system libraries are missing. For bridge changes, run `pnpm --filter @tideline/bridge check:sdk` with the optional SDK installed.

## Pull requests

- Branch from `main` and keep each change focused. Use a descriptive commit subject such as `fix: preserve focus when closing settings`.
- Explain the user need, link related issues and list the checks you ran. Add regression tests for behavior changes. For UI changes, describe keyboard and hands-free use.
- Test gesture rules with synthetic frames. Keep the demo labeled and usable without hardware. Pulse and HRV are for context only.
- Describe any change to camera consent, storage or network traffic. Use synthetic examples in screenshots and logs. See the [security policy](SECURITY.md) for private reports.
