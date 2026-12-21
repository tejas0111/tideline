import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import type { ServerMessage, SignalFrame } from '@tideline/protocol';
import { generateDemoSession } from '@tideline/signal-engine';
import { loadSmartSpectra, startSmartSpectraSource, type RunningSource } from './sources/smartspectra';

export interface BridgeOptions {
  port?: number;
  source?: 'auto' | 'camera' | 'demo';
  apiKey?: string;
  videoPath?: string;
}

export interface Bridge {
  port: number;
  source: () => 'camera' | 'replay';
  close: () => Promise<void>;
}

/**
 * The signal bridge: SmartSpectra (or a labeled replay) in, SignalFrame JSON
 * out over WebSocket. Nothing is persisted.
 */
export async function createBridgeServer(opts: BridgeOptions = {}): Promise<Bridge> {
  const app = express();
  const server: Server = createServer(app);
  const wss = new WebSocketServer({ server, path: '/signals' });

  let activeSource: RunningSource | null = null;
  let demoTimer: NodeJS.Timeout | null = null;
  let demoIndex = 0;
  let demoFrames: SignalFrame[] = [];
  let currentSource: 'camera' | 'replay' = 'replay';
  let sdkAvailable = false;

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

  wss.on('connection', (ws) => {
    ws.send(
      JSON.stringify({
        type: 'hello',
        protocol: 1,
        source: currentSource,
        demo: currentSource === 'replay',
        message: currentSource === 'camera' ? 'Live SmartSpectra camera' : 'Demo signals - not a live measurement',
      } satisfies ServerMessage),
    );
  });

  const startDemo = () => {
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

  sdkAvailable = (await loadSmartSpectra()) !== null;
  const wantsCamera = opts.source === 'camera' || (opts.source !== 'demo' && Boolean(opts.apiKey) && sdkAvailable);

  if (wantsCamera && opts.apiKey) {
    try {
      activeSource = await startSmartSpectraSource({
        apiKey: opts.apiKey,
        videoPath: opts.videoPath,
        onFrame: (frame) => send({ type: 'frame', frame }),
        onStatus: (status, message) => send({ type: 'status', status: status as 'running' | 'starting', message }),
        onError: (message) => send({ type: 'status', status: 'error', message }),
      });
      currentSource = 'camera';
    } catch (err) {
      send({ type: 'status', status: 'error', message: (err as Error).message });
    }
  }
  if (!activeSource) startDemo();

  await new Promise<void>((resolve) => server.listen(opts.port ?? 0, resolve));
  const port = (server.address() as AddressInfo).port;

  return {
    port,
    source: () => currentSource,
    close: async () => {
      if (demoTimer) clearInterval(demoTimer);
      if (activeSource) await activeSource.stop();
      for (const client of wss.clients) client.terminate();
      await new Promise<void>((resolve) => wss.close(() => resolve()));
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
  };
}
