import { afterEach, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import type { ServerMessage } from '@tideline/protocol';
import { createBridgeServer, type Bridge } from '../src/server';

let bridge: Bridge | null = null;
afterEach(async () => {
  if (bridge) await bridge.close();
  bridge = null;
});

describe('bridge demo stream', () => {
  it('serves health and streams labeled demo frames over /signals', async () => {
    bridge = await createBridgeServer({ source: 'demo' });
    const health = await fetch(`http://127.0.0.1:${bridge.port}/health`).then((r) => r.json());
    expect(health.ok).toBe(true);
    expect(health.demo).toBe(true);

    const ws = new WebSocket(`ws://127.0.0.1:${bridge.port}/signals`);
    const messages: ServerMessage[] = [];
    ws.on('message', (data) => messages.push(JSON.parse(String(data)) as ServerMessage));
    await new Promise<void>((resolve, reject) => {
      ws.on('open', () => resolve());
      ws.on('error', reject);
    });
    await new Promise((r) => setTimeout(r, 500));
    ws.close();

    expect(messages[0]?.type).toBe('hello');
    if (messages[0]?.type === 'hello') {
      expect(messages[0].demo).toBe(true);
      expect(messages[0].source).toBe('replay');
    }
    const frames = messages.filter((m) => m.type === 'frame');
    expect(frames.length).toBeGreaterThan(3);
    const first = frames[0]!;
    if (first.type === 'frame') {
      expect(first.frame.source).toBe('replay');
      expect(typeof first.frame.breath.chest).toBe('number');
      expect(first.frame.face.present).toBe(true);
    }
  }, 15_000);
});
