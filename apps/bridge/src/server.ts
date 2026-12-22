import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import type { ServerMessage, SignalFrame } from '@tideline/protocol';
import { generateDemoSession } from '@tideline/signal-engine';
import { loadSmartSpectra, startSmartSpectraSource, type RunningSource } from './sources/smartspectra';

export interface BridgeOptions {
  port?: number;
  host?: string;
  source?: 'auto' | 'camera' | 'demo';
  apiKey?: string;
  videoPath?: string;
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
 * The camera is only opened once a client connects (the reader connects after
 * consent) and is closed when the last client leaves. The server binds to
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
        return LOCAL_HOSTS.has(new URL(origin).hostname);
      } catch {
        return false;
      }
    },
  });

  let activeSource: RunningSource | null = null;
  let cameraStarting = false;
  let demoTimer: NodeJS.Timeout | null = null;
  let demoIndex = 0;
  let demoFrames: SignalFrame[] = [];
  let currentSource: 'camera' | 'replay' = 'replay';
  let sdkAvailable = false;
  let cameraConfigured = false;

  const hello = (): ServerMessage => ({
    type: 'hello',
    protocol: 1,
    source: currentSource,
    demo: currentSource === 'replay',
    message:
      currentSource === 'camera'
        ? 'Live SmartSpectra camera'
        : 'Demo signals - not a live measurement',
  });

  const send = (msg: ServerMessage) => {
    const data = JSON.stringify(msg);
    for (const client of wss.clients) if (client.readyState === WebSocket.OPEN) client.send(data);
  };

  app.get('/health', (_req, res) => {
    res.json({ ok: true, source: currentSource, sdkAvailable, demo: currentSource === 'replay' });
  });
  app.get('/', (_req, res) => {
    res
      .type('text/plain')
      .send(
        'Tideline signal bridge\n\nGET /health\nWS  /signals\n\nSet SMARTSPECTRA_API_KEY and TIDE_SOURCE=camera for live signals; otherwise a labeled demo stream is served.\n',
      );
  });

  const startDemo = () => {
    if (demoTimer) return;
    currentSource = 'replay';
    demoFrames = generateDemoSession();
    demoIndex = 0;
    const step = 1000 / 30;
    demoTimer = setInterval(() => {
      const frame = demoFrames[demoIndex % demoFrames.length]!;
      demoIndex += 1;
      send({ type: 'frame', frame: { ...frame, t: demoIndex * step } });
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
        onFrame: (frame) => send({ type: 'frame', frame }),
        onStatus: (status, message) => send({ type: 'status', status: status as 'running' | 'starting', message }),
        onError: (message) => send({ type: 'status', status: 'error', message }),
      });
      currentSource = 'camera';
      send(hello());
    } catch (err) {
      send({ type: 'status', status: 'error', message: (err as Error).message });
      currentSource = 'replay';
      send(hello());
      startDemo();
    } finally {
      cameraStarting = false;
    }
  };

  wss.on('connection', (ws) => {
    ws.send(JSON.stringify(hello()));
    if (cameraConfigured) void startCamera();
    else startDemo();
    ws.on('close', () => {
      if (wss.clients.size === 0) {
        stopDemo();
        void stopCamera();
      }
    });
  });

  sdkAvailable = (await loadSmartSpectra()) !== null;
  cameraConfigured =
    (opts.source === 'camera' || (opts.source !== 'demo' && Boolean(opts.apiKey) && sdkAvailable)) &&
    Boolean(opts.apiKey);

  if (cameraConfigured) currentSource = 'camera';

  await new Promise<void>((resolve) => server.listen(opts.port ?? 0, opts.host ?? '127.0.0.1', resolve));
  const port = (server.address() as AddressInfo).port;

  return {
    port,
    source: () => currentSource,
    close: async () => {
      stopDemo();
      if (activeSource) await activeSource.stop();
      for (const client of wss.clients) client.terminate();
      await new Promise<void>((resolve) => wss.close(() => resolve()));
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
  };
}
