/**
 * The wire contract between the SmartSpectra bridge and the reader UI.
 * Every source (camera, video file, replay, synthetic, keyboard) produces the
 * same SignalFrame so the gesture engine never knows where data came from.
 */

export type SignalSource = 'camera' | 'replay' | 'synthetic' | 'keyboard';

export interface BreathSample {
  /** Raw chest breathing trace value (SDK units), null when absent. */
  chest: number | null;
  /** Raw abdomen breathing trace value (SDK units), null when absent. */
  abdomen: number | null;
  /** Breaths per minute, when the SDK produced a rate sample. */
  rate: number | null;
  /** 0..1 quality of the breathing signal. */
  confidence: number;
}

export interface FaceSample {
  present: boolean;
  blink: boolean;
  talking: boolean;
  /** Raw SDK expression label, normalized to lower case by the bridge. */
  expression: string | null;
  confidence: number;
}

export interface CardioSample {
  pulse: number | null;
  hrvRmssd: number | null;
  hrvStable: boolean;
}

export type QualityLevel = 'good' | 'fair' | 'poor' | 'unknown';

export interface QualitySample {
  level: QualityLevel;
  /** Human hint from the SDK validation status, e.g. "Move a little closer". */
  hint: string | null;
}

export interface SignalFrame {
  /** Monotonic milliseconds since the session started. */
  t: number;
  source: SignalSource;
  breath: BreathSample;
  face: FaceSample;
  cardio: CardioSample;
  quality: QualitySample;
}

export interface ServerHello {
  type: 'hello';
  protocol: 1;
  source: SignalSource;
  demo: boolean;
  /** True when the bridge is replaying a recorded SmartSpectra session. */
  recorded?: boolean;
  sdkVersion?: string;
  message?: string;
  /** True when the bridge has the SDK and an API key, so it can process frames. */
  canProcessCamera?: boolean;
}

export interface ClientCameraStart {
  type: 'camera-start';
  width: number;
  height: number;
  fps: number;
}

export interface ClientCameraStop {
  type: 'camera-stop';
}

export type ClientMessage = ClientCameraStart | ClientCameraStop;

export interface ServerFrame {
  type: 'frame';
  frame: SignalFrame;
}

export interface ServerStatus {
  type: 'status';
  status: 'starting' | 'running' | 'stopped' | 'error';
  message?: string;
}

export type ServerMessage = ServerHello | ServerFrame | ServerStatus;

export const emptyFrame = (t: number, source: SignalSource = 'replay'): SignalFrame => ({
  t,
  source,
  breath: { chest: null, abdomen: null, rate: null, confidence: 0 },
  face: { present: false, blink: false, talking: false, expression: null, confidence: 0 },
  cardio: { pulse: null, hrvRmssd: null, hrvStable: false },
  quality: { level: 'unknown', hint: null },
});
export * from './frames';
