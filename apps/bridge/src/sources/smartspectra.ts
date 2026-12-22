import type { QualitySample, SignalFrame } from '@tideline/protocol';
import { mapMetrics, mapValidation, type RawMetrics } from '../mapping';

/**
 * Minimal structural typing of the SmartSpectra Node surface we use.
 * The real package is an optional peer dependency: it ships a large native
 * runtime per platform and needs a camera plus an API key, so CI never
 * installs it. The dynamic import keeps this file compiling without it.
 */
interface SmartSpectraModule {
  SmartSpectraSDK: {
    new (options: {
      apiKey: string;
      requestedMetrics: number[];
      enableTelemetry: boolean;
      logLevel?: number;
    }): SmartSpectraSdk;
    /** Static discovery helper documented in the Node.js guide. */
    availableCameras?: () => Array<{ id: string; name: string | null }>;
  };
  breathingMetrics: readonly number[];
  cardioMetrics: readonly number[];
  faceMetrics: readonly number[];
  decodeMetrics: (buf: Buffer) => unknown;
  CameraSelection: { default: unknown };
}

interface SmartSpectraSdk {
  on(event: 'metrics', cb: (buf: Buffer, ts: number) => void): unknown;
  on(event: 'validationStatus', cb: (code: number, ts: number, hint: string) => void): unknown;
  on(event: 'processingStatus', cb: (status: number) => void): unknown;
  on(event: 'error', cb: (code: number, message: string, retryable: boolean) => void): unknown;
  useCamera(selection: unknown, options?: { width?: number; height?: number }): unknown;
  useFile(path: string, options?: { interframeDelayMs?: number }): unknown;
  /** Authenticated readiness verdict; absent on older SDK builds. */
  checkDeviceReadiness?: () => Promise<{ verdict: string; reason: string }>;
  start(): void;
  stopAsync(): Promise<void>;
  destroy(): Promise<void>;
}

export interface CameraSourceOptions {
  apiKey: string;
  /** Optional video file instead of a camera (useful for judges and tests). */
  videoPath?: string;
  onFrame: (frame: SignalFrame) => void;
  onStatus?: (status: string, message?: string) => void;
  onError?: (message: string) => void;
}

export interface RunningSource {
  stop: () => Promise<void>;
  kind: 'camera' | 'file';
}

const SDK_NAME = '@smartspectra/node-sdk';

export async function loadSmartSpectra(): Promise<SmartSpectraModule | null> {
  try {
    const mod = (await import(SDK_NAME)) as unknown as SmartSpectraModule;
    return mod?.SmartSpectraSDK ? mod : null;
  } catch {
    return null;
  }
}

/**
 * The real integration. Requests breathing + cardio + face metrics, disables
 * telemetry, maps validation status to presence/quality and every metrics
 * packet to a SignalFrame. Nothing is stored.
 */
export async function startSmartSpectraSource(opts: CameraSourceOptions): Promise<RunningSource> {
  const mod = await loadSmartSpectra();
  if (!mod) {
    throw new Error(
      `SmartSpectra SDK not installed. Run: pnpm add ${SDK_NAME} --filter @tideline/bridge`,
    );
  }

  const sdk = new mod.SmartSpectraSDK({
    apiKey: opts.apiKey,
    requestedMetrics: [...mod.breathingMetrics, ...mod.cardioMetrics, ...mod.faceMetrics],
    enableTelemetry: false,
    logLevel: 2,
  });

  const startedAt = Date.now();
  let present = false;
  let quality: QualitySample = { level: 'unknown', hint: 'Waiting for the camera' };

  sdk.on('validationStatus', (code, _ts, hint) => {
    const v = mapValidation(code, hint);
    present = v.present;
    quality = v.quality;
  });
  sdk.on('processingStatus', (status) => {
    opts.onStatus?.(status === 3 ? 'running' : 'starting', `processing status ${status}`);
  });
  sdk.on('error', (_code, message, retryable) => {
    opts.onError?.(`${message}${retryable ? ' (retryable)' : ''}`);
  });
  sdk.on('metrics', (buf, _ts) => {
    const decoded = mod.decodeMetrics(buf);
    if (!decoded || Buffer.isBuffer(decoded)) return;
    const frame = mapMetrics(decoded as RawMetrics, Date.now() - startedAt, 'camera', present, quality);
    opts.onFrame(frame);
  });

  if (opts.videoPath) sdk.useFile(opts.videoPath, { interframeDelayMs: 33 });
  else {
    try {
      const cameras = mod.SmartSpectraSDK.availableCameras?.() ?? [];
      opts.onStatus?.('starting', `cameras found: ${cameras.length}`);
    } catch (err) {
      opts.onStatus?.('starting', `camera discovery unavailable: ${(err as Error).message}`);
    }
    sdk.useCamera(mod.CameraSelection.default, { width: 1280, height: 720 });
  }

  try {
    const readiness = await sdk.checkDeviceReadiness?.();
    if (readiness) opts.onStatus?.('running', `device readiness: ${readiness.verdict} - ${readiness.reason}`);
  } catch (err) {
    opts.onStatus?.('running', `device readiness check failed: ${(err as Error).message}`);
  }

  sdk.start();
  opts.onStatus?.('running', opts.videoPath ? `reading ${opts.videoPath}` : 'camera started');

  return {
    kind: opts.videoPath ? 'file' : 'camera',
    stop: async () => {
      await sdk.stopAsync();
      await sdk.destroy();
    },
  };
}
