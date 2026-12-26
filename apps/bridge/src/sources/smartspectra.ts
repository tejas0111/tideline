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
  /** Registers the protobuf class so the root decoder returns objects. */
  setMetricsClass?: (cls: unknown) => void;
  CameraSelection: { default: unknown };
  PixelFormat: { kRGBA: number };
}

interface SmartSpectraSdk {
  on(event: 'metrics', cb: (buf: Buffer, ts: number) => void): unknown;
  on(event: 'validationStatus', cb: (code: number, ts: number, hint: string) => void): unknown;
  on(event: 'processingStatus', cb: (status: number) => void): unknown;
  on(event: 'error', cb: (code: number, message: string, retryable: boolean) => void): unknown;
  useCamera(selection: unknown, options?: { width?: number; height?: number }): unknown;
  useFile(path: string, options?: { interframeDelayMs?: number }): unknown;
  useCustomInput(frameTransform?: number): unknown;
  sendFrame(
    buffer: Uint8Array | Buffer,
    width: number,
    height: number,
    stride: number,
    pixelFormat: number,
    timestampUs: number,
  ): boolean;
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
  onValidation?: (code: number, hint?: string) => void;
}

export interface RunningSource {
  stop: () => Promise<void>;
  kind: 'camera' | 'file';
}

export interface BrowserInputSource {
  kind: 'browser';
  pushFrame: (rgba: Buffer, width: number, height: number, timestampMs: number) => boolean;
  stop: () => Promise<void>;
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
 * The root `decodeMetrics` returns a raw Buffer unless a protobuf class was
 * registered. Prefer the `messages` entry, which decodes directly; fall back
 * to registering its class, then to the root decoder.
 */
async function loadMetricsDecoder(mod: SmartSpectraModule): Promise<(buf: Buffer) => unknown> {
  try {
    const messages = (await import(`${SDK_NAME}/messages`)) as {
      decodeMetrics?: (buf: Uint8Array | ArrayBuffer) => unknown;
      Metrics?: unknown;
    };
    if (messages.decodeMetrics) return (buf) => messages.decodeMetrics?.(buf);
    if (messages.Metrics && mod.setMetricsClass) mod.setMetricsClass(messages.Metrics);
  } catch {
    // Older SDK builds: the root decoder may already be configured.
  }
  return (buf) => mod.decodeMetrics(buf);
}

interface SdkSession {
  sdk: SmartSpectraSdk;
  mod: SmartSpectraModule;
  stop: () => Promise<void>;
}

/**
 * Creates one SDK pipeline and wires the documented events into
 * SignalFrames. Shared by native-camera, video-file and browser-owned input.
 */
async function createSdkSession(opts: CameraSourceOptions): Promise<SdkSession> {
  const mod = await loadSmartSpectra();
  if (!mod) {
    throw new Error(`SmartSpectra SDK not installed. Run: pnpm add ${SDK_NAME} --filter @tideline/bridge`);
  }

  const sdk = new mod.SmartSpectraSDK({
    apiKey: opts.apiKey,
    requestedMetrics: [...mod.breathingMetrics, ...mod.cardioMetrics, ...mod.faceMetrics],
    enableTelemetry: false,
    logLevel: 2,
  });
  const decode = await loadMetricsDecoder(mod);

  const startedAt = Date.now();
  // Until the first validationStatus arrives, do not claim the reader is
  // away: that turned SDK warm-up into an immediate "I'll wait" pause.
  const state: { present: boolean; quality: QualitySample } = {
    present: true,
    quality: { level: 'unknown', hint: 'Waiting for the camera' },
  };

  sdk.on('validationStatus', (code, _ts, hint) => {
    const v = mapValidation(code, hint);
    state.present = v.present;
    state.quality = v.quality;
    opts.onValidation?.(code, hint);
  });
  sdk.on('processingStatus', (status) => {
    opts.onStatus?.(status === 3 ? 'running' : 'starting', `processing status ${status}`);
  });
  sdk.on('error', (_code, message, retryable) => {
    opts.onError?.(`${message}${retryable ? ' (retryable)' : ''}`);
  });
  sdk.on('metrics', (buf) => {
    const decoded = decode(buf);
    if (!decoded || Buffer.isBuffer(decoded)) return;
    opts.onFrame(mapMetrics(decoded as RawMetrics, Date.now() - startedAt, 'camera', state.present, state.quality));
  });

  return {
    sdk,
    mod,
    stop: async () => {
      await sdk.stopAsync();
      await sdk.destroy();
    },
  };
}

/**
 * Native path: the SDK owns the camera (or reads a video file).
 */
export async function startSmartSpectraSource(opts: CameraSourceOptions): Promise<RunningSource> {
  const { sdk, mod, stop } = await createSdkSession(opts);

  if (opts.videoPath) {
    const delay = Number(process.env.TIDE_FRAME_DELAY_MS ?? 33);
    sdk.useFile(opts.videoPath, { interframeDelayMs: Number.isFinite(delay) && delay >= 0 ? delay : 33 });
  }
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

  return { kind: opts.videoPath ? 'file' : 'camera', stop };
}

/**
 * Browser-owned path: the web UI asks for camera permission, captures RGBA
 * frames and sends them here, where they are pushed into the SDK through its
 * documented custom-input API.
 */
export async function startBrowserInputSource(opts: CameraSourceOptions): Promise<BrowserInputSource> {
  const { sdk, mod, stop } = await createSdkSession(opts);
  sdk.useCustomInput();
  sdk.start();
  opts.onStatus?.('running', 'browser camera frames accepted');

  return {
    kind: 'browser',
    pushFrame: (rgba, width, height, timestampMs) =>
      sdk.sendFrame(rgba, width, height, width * 4, mod.PixelFormat.kRGBA, Math.round(timestampMs * 1000)),
    stop,
  };
}
