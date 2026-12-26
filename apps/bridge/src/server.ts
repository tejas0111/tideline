import { createServer, type Server, type ServerResponse } from 'node:http';
import { CaptureStats } from './stats';
import type { AddressInfo } from 'node:net';
import { createWriteStream, existsSync, readFileSync, type WriteStream } from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import { decodeFrameHeader, type ServerMessage, type SignalFrame } from '@tideline/protocol';
import { generateDemoSession } from '@tideline/signal-engine';
import {
  loadSmartSpectra,
  startBrowserInputSource,
  startSmartSpectraSource,
  type BrowserInputSource,
  type RunningSource,
} from './sources/smartspectra';

export interface BridgeOptions {
  port?: number;
  host?: string;
  source?: 'auto' | 'camera' | 'demo';
  apiKey?: string;
  videoPath?: string;
  /** Append every outgoing SignalFrame as JSONL (a real session becomes a replay). */
  recordPath?: string;
  /** Stream a previously recorded JSONL session instead of the synthetic demo. */
  replayPath?: string;
}

export interface Bridge {
  port: number;
  source: () => 'camera' | 'replay';
  close: () => Promise<void>;
}

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

/**
 * The signal bridge: SmartSpectra (or a labeled replay) in, SignalFrame JSON
 * out over WebSocket. Nothing is persisted.
 *
 * Camera frames can come from two places: the SDK's own camera (explicit
 * TIDE_SOURCE=camera) or the browser, which asks the user for permission and
 * pushes RGBA frames here for the SDK's custom-input API. The server binds to
 * localhost and rejects cross-origin WebSocket handshakes.
 */
export async function createBridgeServer(opts: BridgeOptions = {}): Promise<Bridge> {
  const app = express();
  const server: Server = createServer(app);
  const wss = new WebSocketServer({
    server,
    path: '/signals',
    verifyClient: (info: { origin?: string; req?: { headers?: Record<string, string | string[] | undefined> } }) => {
      const origin = info.origin;
      if (!origin) return true; // native clients (tests, CLI) send no Origin
      try {
        const url = new URL(origin);
        // The published site may use this local bridge for camera mode; a page
        // served by this bridge itself is same-host. Any other origin is rejected.
        const reqHost = info.req?.headers?.host;
        return LOCAL_HOSTS.has(url.hostname) || url.hostname === 'tejas0111.github.io' || url.host === reqHost;
      } catch {
        return false;
      }
    },
  });

  let activeSource: RunningSource | null = null;
  let browserSource: BrowserInputSource | null = null;
  let browserStarting = false;
  let cameraStarting = false;
  let demoTimer: NodeJS.Timeout | null = null;
  let demoIndex = 0;
  let demoFrames: SignalFrame[] = [];
  let currentSource: 'camera' | 'replay' = 'replay';
  let sdkAvailable = false;
  let cameraConfigured = false;
  let recorder: WriteStream | null = null;
  let replayFrames: SignalFrame[] | null = null;

  if (opts.replayPath) {
    replayFrames = readFileSync(opts.replayPath, 'utf8')
      .split('\n')
      .filter(Boolean)
      .map((line) => JSON.parse(line) as SignalFrame);
  }
  if (opts.recordPath) recorder = createWriteStream(opts.recordPath, { flags: 'a' });

  const hello = (): ServerMessage => {
    const recorded = currentSource === 'replay' && replayFrames !== null;
    return {
      type: 'hello',
      protocol: 1,
      source: currentSource,
      demo: currentSource === 'replay' && !recorded,
      recorded,
      canProcessCamera: sdkAvailable && Boolean(opts.apiKey),
      message:
        currentSource === 'camera'
          ? 'Live SmartSpectra camera'
          : recorded
            ? 'Recorded SmartSpectra session - real signals replayed'
            : 'Demo signals - not a live measurement',
    };
  };

  // HTTP subscribers (same-origin page behind a private tunnel): SSE frames.
  const sseClients = new Set<ServerResponse>();
  const send = (msg: ServerMessage) => {
    const data = JSON.stringify(msg);
    for (const client of wss.clients) if (client.readyState === WebSocket.OPEN) client.send(data);
    for (const client of sseClients) client.write(`data: ${data}\n\n`);
  };
  const ssePing = setInterval(() => {
    for (const client of sseClients) client.write(': ping\n\n');
  }, 15_000);

  let lastValidationCode = -1;
  const logValidation = (code: number, hint?: string) => {
    if (code === lastValidationCode) return;
    lastValidationCode = code;
    console.log(`[bridge] validation ${code}${hint ? ` - ${hint}` : ''}`);
  };
  const stats = new CaptureStats();
  const sendFrame = (frame: SignalFrame) => {
    if (currentSource === 'camera') stats.add(frame);
    send({ type: 'frame', frame });
    if (recorder) recorder.write(`${JSON.stringify(frame)}\n`);
  };

  // Same-origin HTTP transport: SSE for signal frames, POST for camera frames.
  app.get('/signals/stream', (req, res) => {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    res.write('retry: 2000\n\n');
    res.write(`data: ${JSON.stringify(hello())}\n\n`);
    sseClients.add(res);
    if (opts.source === 'camera' && cameraConfigured) void startCamera();
    else startDemo();
    req.on('close', () => {
      if (!sseClients.delete(res)) return;
      if (sseClients.size === 0 && wss.clients.size === 0) {
        stopDemo();
        if (!opts.videoPath) void stopCamera();
        void stopBrowserInput();
      }
    });
  });
  app.post('/camera/start', express.json(), (_req, res) => {
    void ensureBrowserInput();
    res.json({ ok: true });
  });
  app.post('/camera/stop', (_req, res) => {
    void stopBrowserInput();
    res.json({ ok: true });
  });
  app.post('/signals/frame', express.raw({ type: '*/*', limit: '4mb' }), (req, res) => {
    const body = req.body as Buffer;
    if (String(req.query.fmt ?? 'rgba') === 'jpeg') {
      // Remote pages send JPEG (a few KB per frame) so they can afford a frame
      // rate the SDK accepts; decode it here into the RGBA the SDK wants.
      void (async () => {
        try {
          const jpeg = (await import('jpeg-js')) as unknown as {
            decode: (data: Buffer, opts: { useTArray: boolean }) => { width: number; height: number; data: Uint8Array };
          };
          const img = jpeg.decode(body, { useTArray: true });
          await pushDecodedFrame(Buffer.from(img.data.buffer, img.data.byteOffset, img.data.byteLength), img.width, img.height);
        } catch (err) {
          console.error(`[bridge] jpeg frame failed: ${(err as Error).message}`);
        }
      })();
    } else if (body && body.length > 16) {
      void pushBrowserFrame(body);
    }
    res.json({ ok: true });
  });

  app.get('/health', (_req, res) => {
    const recorded = currentSource === 'replay' && replayFrames !== null;
    res.json({
      ok: true,
      source: currentSource,
      sdkAvailable,
      demo: currentSource === 'replay' && !recorded,
      recorded,
      browserInput: browserSource !== null,
    });
  });
  // When the web app has been built, serve it from the bridge too: one origin
  // for the page and its signal socket (useful behind a private tunnel, where
  // the auth cookie only travels same-origin). A meta tag tells the page to
  // connect to this host instead of localhost.
  const distDir = fileURLToPath(new URL('../../web/dist', import.meta.url));
  const distIndex = existsSync(`${distDir}/index.html`) ? readFileSync(`${distDir}/index.html`, 'utf8') : null;
  if (distIndex !== null) {
    app.use(express.static(distDir, { index: false }));
    const page = distIndex.replace('<head>', '<head>\n    <meta name="tideline-bridge" content="same-origin" />');
    app.get('/', (_req, res) => res.type('html').send(page));
  } else {
    app.get('/', (_req, res) => {
      res
        .type('text/plain')
        .send(
          'Tideline signal bridge\n\nGET /health\nWS  /signals\n\nSet SMARTSPECTRA_API_KEY and TIDE_SOURCE=camera for native camera signals, or let the browser send camera frames. Otherwise a labeled demo stream is served.\n',
        );
    });
  }

  const startDemo = () => {
    if (demoTimer) return;
    currentSource = 'replay';
    demoFrames = replayFrames ?? generateDemoSession();
    demoIndex = 0;
    const step = 1000 / 30;
    demoTimer = setInterval(() => {
      const frame = demoFrames[demoIndex % demoFrames.length]!;
      demoIndex += 1;
      sendFrame({ ...frame, t: demoIndex * step });
    }, step);
  };

  const stopDemo = () => {
    if (demoTimer) clearInterval(demoTimer);
    demoTimer = null;
  };

  const stopCamera = async () => {
    if (!activeSource) return;
    await activeSource.stop();
    activeSource = null;
    currentSource = 'replay';
    send(hello());
  };

  const startCamera = async () => {
    if (activeSource || cameraStarting || !cameraConfigured || !opts.apiKey) return;
    cameraStarting = true;
    try {
      activeSource = await startSmartSpectraSource({
        apiKey: opts.apiKey,
        videoPath: opts.videoPath,
        onFrame: (frame) => sendFrame(frame),
        onStatus: (status, message) => {
          console.log(`[bridge] ${status}: ${message}`);
          send({ type: 'status', status: status as 'running' | 'starting', message });
        },
        onError: (message) => {
          console.error(`[bridge] error: ${message}`);
          send({ type: 'status', status: 'error', message });
        },
        onValidation: logValidation,
      });
      currentSource = 'camera';
      send(hello());
    } catch (err) {
      console.error(`[bridge] camera source failed: ${(err as Error).message}`);
      send({ type: 'status', status: 'error', message: (err as Error).message });
      currentSource = 'replay';
      send(hello());
      startDemo();
    } finally {
      cameraStarting = false;
    }
  };

  const stopBrowserInput = async () => {
    if (!browserSource) return;
    await browserSource.stop();
    browserSource = null;
    currentSource = 'replay';
    send(hello());
  };

  const ensureBrowserInput = async (): Promise<void> => {
    if (browserSource || browserStarting) return;
    if (!opts.apiKey || !sdkAvailable) {
      send({
        type: 'status',
        status: 'error',
        message: 'Camera frames need @smartspectra/node-sdk and SMARTSPECTRA_API_KEY on this bridge.',
      });
      return;
    }
    browserStarting = true;
    try {
      await stopCamera();
      stopDemo();
      browserSource = await startBrowserInputSource({
        apiKey: opts.apiKey,
        onFrame: (frame) => sendFrame(frame),
        onStatus: (status, message) => {
          console.log(`[bridge] ${status}: ${message}`);
          send({ type: 'status', status: status as 'running' | 'starting', message });
        },
        onError: (message) => {
          console.error(`[bridge] error: ${message}`);
          send({ type: 'status', status: 'error', message });
        },
        onValidation: logValidation,
      });
      currentSource = 'camera';
      send(hello());
    } catch (err) {
      send({ type: 'status', status: 'error', message: (err as Error).message });
    } finally {
      browserStarting = false;
    }
  };

  // Browser frames (WebSocket or HTTP POST) get a continuous monotonic clock
  // here: a dropped or slow upload must not look like a timestamp gap to the SDK.
  let lastBrowserPushAt = 0;
  let bridgedTsMs = 0;
  let frameCount = 0;
  const frameStatsAt = Date.now();
  const pushDecodedFrame = async (rgba: Buffer, width: number, height: number): Promise<void> => {
    frameCount += 1;
    if (frameCount % 30 === 0) {
      const secs = (Date.now() - frameStatsAt) / 1000;
      console.log(`[bridge] frames ${frameCount} in ${secs.toFixed(1)}s = ${(frameCount / secs).toFixed(1)} fps (${width}x${height})`);
    }
    if (!browserSource) await ensureBrowserInput();
    if (!browserSource) return;
    // Space SDK timestamps at the capture cadence (24 fps). The page samples the
    // camera at 24 Hz; upload jitter or a skipped frame must not read as a
    // slowdown of the source, which makes the SDK stop with "frame rate low".
    lastBrowserPushAt = Date.now();
    bridgedTsMs += 1000 / 24;
    try {
      browserSource.pushFrame(rgba, width, height, bridgedTsMs);
    } catch (err) {
      // A rejected frame (for example a gap after a stalled upload) must never
      // take the whole bridge down: log it and start a fresh SDK session.
      console.error(`[bridge] browser frame rejected: ${(err as Error).message}`);
      await stopBrowserInput();
    }
  };
  const pushBrowserFrame = async (message: Buffer): Promise<void> => {
    const header = decodeFrameHeader(message);
    if (!header) return;
    await pushDecodedFrame(message.subarray(16), header.width, header.height);
  };

  wss.on('connection', (ws) => {
    ws.send(JSON.stringify(hello()));
    if (opts.source === 'camera' && cameraConfigured) void startCamera();
    else startDemo();

    ws.on('message', (data, isBinary) => {
      if (isBinary) {
        void pushBrowserFrame(Buffer.from(data as Buffer));
        return;
      }
      try {
        const msg = JSON.parse(String(data)) as { type?: string };
        if (msg.type === 'camera-start') void ensureBrowserInput();
        else if (msg.type === 'camera-stop') void stopBrowserInput();
      } catch {
        // Ignore malformed control messages.
      }
    });

    ws.on('close', () => {
      if (wss.clients.size === 0) {
        stopDemo();
        // A headless file capture has no browser client by design.
        if (!opts.videoPath) void stopCamera();
        void stopBrowserInput();
      }
    });
  });

  sdkAvailable = (await loadSmartSpectra()) !== null;
  cameraConfigured =
    (opts.source === 'camera' || (opts.source !== 'demo' && Boolean(opts.apiKey) && sdkAvailable)) &&
    Boolean(opts.apiKey);
  if (opts.source === 'camera' && cameraConfigured) currentSource = 'camera';

  await new Promise<void>((resolve) => server.listen(opts.port ?? 0, opts.host ?? '127.0.0.1', resolve));
  const port = (server.address() as AddressInfo).port;
  // A recorded clip is a headless capture: start it without waiting for a
  // browser client, and keep it running when no client is attached.
  if (opts.source === 'camera' && cameraConfigured && opts.videoPath) void startCamera();

  return {
    port,
    source: () => currentSource,
    close: async () => {
      clearInterval(ssePing);
      for (const client of sseClients) client.end();
      sseClients.clear();
      if (stats.summary().frames > 0) {
        console.log(`[bridge] capture summary: ${JSON.stringify(stats.summary())}`);
      }
      stopDemo();
      if (recorder) await new Promise<void>((resolve) => recorder?.end(resolve));
      if (activeSource) await activeSource.stop();
      if (browserSource) await browserSource.stop();
      for (const client of wss.clients) client.terminate();
      await new Promise<void>((resolve) => wss.close(() => resolve()));
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
  };
}
