import { afterEach, describe, expect, it } from 'vitest';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { WebSocket } from 'ws';
import type { ServerMessage, SignalFrame } from '@tideline/protocol';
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
    const deadline = Date.now() + 5000;
    while (messages.filter((m) => m.type === 'frame').length < 5 && Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 50));
    }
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

  it('accepts browser camera frames and says plainly when it cannot process them', async () => {    bridge = await createBridgeServer({ source: 'demo' });
    const ws = new WebSocket(`ws://127.0.0.1:${bridge.port}/signals`);
    const messages: ServerMessage[] = [];
    ws.on('message', (data) => messages.push(JSON.parse(String(data)) as ServerMessage));
    await new Promise<void>((resolve, reject) => {
      ws.on('open', () => resolve());
      ws.on('error', reject);
    });
    ws.send(JSON.stringify({ type: 'camera-start', width: 2, height: 2, fps: 12 }));
    await new Promise((r) => setTimeout(r, 200));
    const frame = Buffer.alloc(16 + 2 * 2 * 4);
    frame.writeUInt32LE(2, 0);
    frame.writeUInt32LE(2, 4);
    frame.writeDoubleLE(1, 8);
    ws.send(frame);
    await new Promise((r) => setTimeout(r, 400));
    ws.close();
    const statuses = messages.filter((m) => m.type === 'status');
    expect(statuses.some((m) => m.type === 'status' && /SMARTSPECTRA_API_KEY/.test(m.message ?? ''))).toBe(true);
  }, 15_000);

  it('rejects a non-local WebSocket origin', async () => {
    bridge = await createBridgeServer({ source: 'demo' });
    const ws = new WebSocket(`ws://127.0.0.1:${bridge.port}/signals`, { origin: 'https://evil.example' });
    const outcome = await new Promise<string>((resolve) => {
      ws.on('open', () => resolve('open'));
      ws.on('error', (err) => resolve(`error: ${err.message}`));
    });
    ws.terminate();
    expect(outcome).toMatch(/error/i);
  }, 15_000);

  it('accepts a localhost origin', async () => {
    bridge = await createBridgeServer({ source: 'demo' });
    const ws = new WebSocket(`ws://127.0.0.1:${bridge.port}/signals`, { origin: 'http://localhost:5173' });
    const outcome = await new Promise<string>((resolve) => {
      ws.on('open', () => resolve('open'));
      ws.on('error', (err) => resolve(`error: ${err.message}`));
    });
    ws.close();
    expect(outcome).toBe('open');
  }, 15_000);

  it('survives malformed binary and control messages', async () => {
    bridge = await createBridgeServer({ source: 'demo' });
    const ws = new WebSocket(`ws://127.0.0.1:${bridge.port}/signals`);
    await new Promise<void>((resolve, reject) => {
      ws.on('open', () => resolve());
      ws.on('error', reject);
    });
    ws.send(Buffer.from([1, 2, 3]));          // shorter than the header
    ws.send(Buffer.alloc(20));                 // header claims 0x0 pixels
    ws.send('not json');
    ws.send(JSON.stringify({ type: 'wat' }));
    await new Promise((r) => setTimeout(r, 350));
    const health = await fetch(`http://127.0.0.1:${bridge.port}/health`).then((r) => r.json());
    expect(health.ok).toBe(true);
    ws.close();
  }, 15_000);

  it('records a real stream once and replays it later', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'tideline-'));
    const file = join(dir, 'session.jsonl');

    const recorder = await createBridgeServer({ source: 'demo', recordPath: file });
    const ws = new WebSocket(`ws://127.0.0.1:${recorder.port}/signals`);
    let received = 0;
    ws.on('message', () => {
      received += 1;
    });
    await new Promise<void>((resolve, reject) => {
      ws.on('open', () => resolve());
      ws.on('error', reject);
    });
    // Wait for actual frames, not wall-clock time: a loaded machine may only
    // deliver a handful of frames in any fixed window.
    const deadline = Date.now() + 5000;
    while (received < 10 && Date.now() < deadline) await new Promise((r) => setTimeout(r, 50));
    ws.close();
    await recorder.close();

    const lines = readFileSync(file, 'utf8').split('\n').filter(Boolean);
    expect(lines.length).toBeGreaterThan(5);
    const first = JSON.parse(lines[0]!) as SignalFrame;
    expect(typeof first.breath.chest).toBe('number');

    bridge = await createBridgeServer({ source: 'demo', replayPath: file });
    const ws2 = new WebSocket(`ws://127.0.0.1:${bridge.port}/signals`);
    const frames: SignalFrame[] = [];
    ws2.on('message', (data) => {
      const msg = JSON.parse(String(data)) as ServerMessage;
      if (msg.type === 'frame') frames.push(msg.frame);
    });
    await new Promise<void>((resolve, reject) => {
      ws2.on('open', () => resolve());
      ws2.on('error', reject);
    });
    const replayDeadline = Date.now() + 5000;
    while (frames.length < 3 && Date.now() < replayDeadline) await new Promise((r) => setTimeout(r, 50));
    ws2.close();

    expect(frames.length).toBeGreaterThan(2);
    expect(frames[0]!.breath.chest).toBe(first.breath.chest);
    rmSync(dir, { recursive: true, force: true });
  }, 20_000);
});
