import { createServer, type Server } from 'node:http';
import { CaptureStats } from './stats';
import type { AddressInfo } from 'node:net';
import { createWriteStream, readFileSync, type WriteStream } from 'node:fs';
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
    verifyClient: (info: { origin?: string }) => {
      const origin = info.origin;
      if (!origin) return true; // native clients (tests, CLI) send no Origin
      try {
        const host = new URL(origin).hostname;
        // The published site may use this local bridge for camera mode; any
        // other origin is rejected (the bridge still binds to loopback only).
        return LOCAL_HOSTS.has(host) || host === 'tejas0111.github.io';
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

  const send = (msg: ServerMessage) => {
    const data = JSON.stringify(msg);
    for (const client of wss.clients) if (client.readyState === WebSocket.OPEN) client.send(data);
  };

  const stats = new CaptureStats();
  const sendFrame = (frame: SignalFrame) => {
    if (currentSource === 'camera') stats.add(frame);
    send({ type: 'frame', frame });
    if (recorder) recorder.write(`${JSON.stringify(frame)}\n`);
  };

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
  app.get('/', (_req, res) => {
    res
      .type('text/plain')
      .send(
        'Tideline signal bridge\n\nGET /health\nWS  /signals\n\nSet SMARTSPECTRA_API_KEY and TIDE_SOURCE=camera for native camera signals, or let the browser send camera frames. Otherwise a labeled demo stream is served.\n',
      );
  });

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
      });
      currentSource = 'camera';
      send(hello());
    } catch (err) {
      send({ type: 'status', status: 'error', message: (err as Error).message });
    } finally {
      browserStarting = false;
    }
  };

  const pushBrowserFrame = async (message: Buffer): Promise<void> => {
    const header = decodeFrameHeader(message);
    if (!header) return;
    if (!browserSource) await ensureBrowserInput();
    if (!browserSource) return;
    browserSource.pushFrame(message.subarray(16), header.width, header.height, header.timestampMs);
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
