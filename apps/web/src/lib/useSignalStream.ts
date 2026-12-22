import { useEffect, useRef, useState } from 'react';
import type { ServerMessage, SignalFrame } from '@tideline/protocol';
import { generateDemoSession } from '@tideline/signal-engine';

export type SourceMode = 'demo' | 'live';

export interface StreamStatus {
  mode: SourceMode;
  connected: boolean;
  live: boolean;
  message: string | null;
}

/**
 * One contract for both sources: live frames from the SmartSpectra bridge over
 * WebSocket, or a deterministic replay in the browser. Consumers never branch.
 */
export function useSignalStream(mode: SourceMode, onFrame: (frame: SignalFrame) => void): StreamStatus {
  const cb = useRef(onFrame);
  cb.current = onFrame;
  const [status, setStatus] = useState<StreamStatus>({ mode, connected: false, live: false, message: null });

  useEffect(() => {
    let cancelled = false;
    if (mode === 'live') {
      let ws: WebSocket | null = null;
      let retry: number | undefined;
      const connect = () => {
        const host = window.location.hostname || 'localhost';
      const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
      ws = new WebSocket(`${proto}://${host}:8787/signals`);
        ws.onopen = () => setStatus({ mode, connected: true, live: true, message: null });
        ws.onmessage = (ev) => {
          try {
            const msg = JSON.parse(String(ev.data)) as ServerMessage;
            if (msg.type === 'frame') cb.current(msg.frame);
            else if (msg.type === 'hello') setStatus({ mode, connected: true, live: !msg.demo, message: msg.message ?? null });
            else if (msg.type === 'status' && msg.status === 'error') setStatus((s) => ({ ...s, message: msg.message ?? 'Bridge error' }));
          } catch {
            // Ignore malformed packets rather than breaking the session.
          }
        };
        ws.onerror = () =>
          setStatus({ mode, connected: false, live: false, message: 'No camera bridge on this machine. Demo signals are one click away.' });
        ws.onclose = () => {
          if (!cancelled) retry = window.setTimeout(connect, 3000);
        };
      };
      connect();
      return () => {
        cancelled = true;
        if (retry) clearTimeout(retry);
        ws?.close();
      };
    }

    const frames = generateDemoSession();
    const step = 1000 / 30;
    let i = 0;
    const timer = window.setInterval(() => {
      const f = frames[i % frames.length]!;
      i++;
      cb.current({ ...f, t: i * step });
    }, step);
    setStatus({ mode, connected: true, live: false, message: 'Demo signals - not a live measurement' });
    return () => clearInterval(timer);
  }, [mode]);

  return status;
}
