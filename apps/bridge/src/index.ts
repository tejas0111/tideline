import { createBridgeServer } from './server';

const bridge = await createBridgeServer({
  port: Number(process.env.PORT ?? 8787),
  source: (process.env.TIDE_SOURCE ?? 'auto') as 'auto' | 'camera' | 'demo',
  apiKey: process.env.SMARTSPECTRA_API_KEY ?? '',
  videoPath: process.env.SMARTSPECTRA_VIDEO || undefined,
  recordPath: process.env.TIDE_RECORD || undefined,
  replayPath: process.env.TIDE_REPLAY || undefined,
});

console.log(`[bridge] listening on http://localhost:${bridge.port} (source: ${bridge.source()})`);

const shutdown = async () => {
  await bridge.close();
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
