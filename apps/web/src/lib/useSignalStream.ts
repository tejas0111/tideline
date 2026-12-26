import { useEffect, useRef, useState } from 'react';
import type { ClientMessage, ServerMessage, SignalFrame } from '@tideline/protocol';
import { generateDemoSession } from '@tideline/signal-engine';
import { encodeRgbaFrame } from '@tideline/protocol';
import { bridgeSocketUrl, isLocalBridgeUrl } from './bridgeUrl';

export type SourceMode = 'demo' | 'live';

export type CameraState = 'off' | 'requesting' | 'active' | 'denied' | 'unavailable' | 'error';

export interface CameraStatus {
  state: CameraState;
  message: string | null;
}

export interface StreamStatus {
  mode: SourceMode;
  connected: boolean;
  live: boolean;
  /** True when the bridge replays a recorded SmartSpectra session. */
  recorded: boolean;
  message: string | null;
  camera: CameraStatus;
}

interface Options {
  /** Ask the browser for the camera and stream RGBA frames to the bridge. */
  camera?: boolean;
  /** Capture rate for browser-owned frames. */
  fps?: number;
}

const CAPTURE_FPS = 24;

/**
 * One contract for every source: live frames from the SmartSpectra bridge over
 * WebSocket (optionally with a browser-owned camera), or a deterministic replay.
 * Consumers never branch on the source.
 */
export function useSignalStream(
  mode: SourceMode,
  onFrame: (frame: SignalFrame) => void,
  options: Options = {},
): StreamStatus & { preview: MediaStream | null } {
  const cb = useRef(onFrame);
  cb.current = onFrame;
  const [preview, setPreview] = useState<MediaStream | null>(null);
  const [status, setStatus] = useState<StreamStatus>({
    mode,
    connected: false,
    live: false,
    recorded: false,
    message: null,
    camera: { state: 'off', message: null },
  });

  const wantsCamera = options.camera === true;

  useEffect(() => {
    let cancelled = false;
    if (mode === 'live') {
      let ws: WebSocket | null = null;
      let retry: number | undefined;
      let captureTimer: number | undefined;
      let media: MediaStream | null = null;
      let video: HTMLVideoElement | null = null;
      let canvas: HTMLCanvasElement | null = null;
      let announced = false;

      const announceCamera = () => {
        if (announced || !ws || ws.readyState !== WebSocket.OPEN || !canvas) return;
        const msg: ClientMessage = { type: 'camera-start', width: canvas.width, height: canvas.height, fps: captureFps };
        ws.send(JSON.stringify(msg));
        announced = true;
      };

      const stopCamera = () => {
        if (captureTimer) {
          clearInterval(captureTimer);
          captureTimer = undefined;
        }
        media?.getTracks().forEach((t) => t.stop());
        media = null;
        video = null;
        canvas = null;
        announced = false;
        setPreview(null);
      };

      const startCamera = async () => {
        if (!wantsCamera) return;
        if (media) return;
        if (!ws || ws.readyState !== WebSocket.OPEN) {
          setStatus((s) => ({
            ...s,
            camera: { state: 'off', message: 'The camera starts once the signal bridge connects.' },
          }));
          return;
        }
        setStatus((s) => ({ ...s, camera: { state: 'requesting', message: 'Asking for camera permission…' } }));
        try {
          media = await navigator.mediaDevices.getUserMedia({
            video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
            audio: false,
          });
          if (cancelled) {
            stopCamera();
            return;
          }
          video = document.createElement('video');
          video.muted = true;
          video.playsInline = true;
          video.srcObject = media;
          await video.play();
          if (cancelled) {
            stopCamera();
            return;
          }
          setPreview(media);

          canvas = document.createElement('canvas');
          const srcW = video.videoWidth || 640;
          const srcH = video.videoHeight || 480;
          canvas.width = Math.min(srcW, maxCaptureWidth);
          canvas.height = Math.round((canvas.width * srcH) / srcW);
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          setStatus((s) => ({ ...s, camera: { state: 'active', message: 'Camera on - processed on this device' } }));
          announceCamera();

          captureTimer = window.setInterval(() => {
            if (!ws || ws.readyState !== WebSocket.OPEN || !ctx || !video || video.readyState < 2 || !canvas) return;
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
            ws.send(encodeRgbaFrame(image.data, canvas.width, canvas.height, performance.now()));
          }, 1000 / captureFps);
        } catch (err) {
          stopCamera();
          const name = (err as DOMException)?.name ?? '';
          const denied = name === 'NotAllowedError' || name === 'SecurityError';
          const missing = name === 'NotFoundError' || name === 'DevicesNotFoundError' || name === 'OverconstrainedError';
          setStatus((s) => ({
            ...s,
            camera: {
              state: denied ? 'denied' : missing ? 'unavailable' : 'error',
              message: denied
                ? 'Camera permission was declined. Demo signals still work.'
                : missing
                  ? 'No camera found on this device. Demo signals still work.'
                  : `Camera error: ${(err as Error).message}`,
            },
          }));
        }
      };

      const socketUrl = bridgeSocketUrl(window.location);
      // A remote bridge (a phone reaching a computer, or a published ?bridge= URL)
      // gets smaller frames at a lower rate: 640x480 RGBA at 24 fps is ~29 MB/s.
      const remoteBridge = !isLocalBridgeUrl(socketUrl);
      const captureFps = remoteBridge ? 8 : CAPTURE_FPS;
      const maxCaptureWidth = remoteBridge ? 480 : 640;

      const connect = () => {
        ws = new WebSocket(socketUrl);
        ws.onopen = () => {
          setStatus((s) => ({ ...s, connected: true, live: true }));
          announceCamera();
          // Only capture once there is somewhere to send frames.
          void startCamera();
        };
        ws.onmessage = (ev) => {
          try {
            const msg = JSON.parse(String(ev.data)) as ServerMessage;
            if (msg.type === 'frame') cb.current(msg.frame);
            else if (msg.type === 'hello')
              setStatus((s) => ({
                ...s,
                connected: true,
                live: !msg.demo,
                recorded: msg.recorded === true,
                message: msg.message ?? null,
              }));
            else if (msg.type === 'status' && msg.status === 'error')
              setStatus((s) => ({ ...s, message: msg.message ?? 'Bridge error' }));
          } catch {
            // Ignore malformed packets rather than breaking the session.
          }
        };
        ws.onerror = () =>
          setStatus((s) => ({
            ...s,
            connected: false,
            live: false,
            message: 'No camera bridge on this machine. Demo signals are one click away.',
          }));
        ws.onclose = () => {
          announced = false;
          stopCamera();
          if (!cancelled) retry = window.setTimeout(connect, 3000);
        };
      };

      connect();

      return () => {
        cancelled = true;
        if (retry) clearTimeout(retry);
        if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: 'camera-stop' } satisfies ClientMessage));
        stopCamera();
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
    setStatus({ mode, connected: true, live: false, recorded: false, message: 'Demo signals - not a live measurement', camera: { state: 'off', message: null } });
    return () => clearInterval(timer);
  }, [mode, wantsCamera]);

  return { ...status, preview };
}
