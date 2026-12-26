import type {
  BreathSample,
  CardioSample,
  FaceSample,
  QualityLevel,
  QualitySample,
  SignalFrame,
  SignalSource,
} from '@tideline/protocol';

/**
 * A structural subset of the decoded SmartSpectra Metrics protobuf.
 * Field names follow the official Node.js metrics guide (v3.5.0).
 */
export interface RawMetrics {
  breathing?: {
    upperTrace?: Array<{ value?: number }>;
    lowerTrace?: Array<{ value?: number }>;
    rate?: Array<{ value?: number; confidence?: number; stable?: boolean }>;
  };
  cardio?: {
    pulseRate?: Array<{ value?: number; confidence?: number }>;
    hrv?: Array<{ rmssd?: number; stable?: boolean }>;
  };
  face?: {
    blinking?: Array<{ detected?: boolean; stable?: boolean }>;
    talking?: Array<{ detected?: boolean }>;
    expression?: Array<unknown>;
  };
}

const lastOf = <T>(arr?: T[] | null): T | undefined =>
  Array.isArray(arr) && arr.length > 0 ? arr[arr.length - 1] : undefined;

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

const EXPRESSION_TYPES: Record<number, string> = {
  0: 'unspecified',
  1: 'angry',
  2: 'contempt',
  3: 'disgust',
  4: 'fear',
  5: 'happy',
  6: 'neutral',
  7: 'sad',
  8: 'surprise',
};

function expressionLabel(v: unknown): string | null {
  if (typeof v === 'string') return v.toLowerCase();
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>;
    // Documented SDK shape: { stable, timestamp, scores: [{ type, confidence }] }
    if (Array.isArray(o.scores)) {
      let bestType: unknown = null;
      let bestConfidence = -1;
      for (const raw of o.scores) {
        if (!raw || typeof raw !== 'object') continue;
        const score = raw as Record<string, unknown>;
        const rawConfidence = typeof score.confidence === 'number' ? score.confidence : 0;
        // The SDK documents confidence as a percentage (0-100); accept 0-1 too.
        const confidence = rawConfidence > 1 ? rawConfidence / 100 : rawConfidence;
        if (confidence > bestConfidence) {
          bestConfidence = confidence;
          bestType = score.type;
        }
      }
      // A low-confidence expression must not undo a page.
      if (bestConfidence < 0.5) return null;
      if (typeof bestType === 'string') return bestType.toLowerCase();
      if (typeof bestType === 'number') return EXPRESSION_TYPES[bestType] ?? `expression-${bestType}`;
    }
    // Tolerate simpler shapes from older builds or tests.
    for (const key of ['expression', 'label', 'value', 'name']) {
      const found = o[key];
      if (typeof found === 'string') return found.toLowerCase();
      if (typeof found === 'number') return String(found);
    }
  }
  return null;
}

/** Map one decoded metrics packet to the wire frame the reader understands. */
export function mapMetrics(
  raw: RawMetrics,
  t: number,
  source: SignalSource,
  present: boolean,
  quality: QualitySample,
): SignalFrame {
  const chest = num(lastOf(raw.breathing?.upperTrace)?.value);
  const abdomen = num(lastOf(raw.breathing?.lowerTrace)?.value);
  const rateSample = lastOf(raw.breathing?.rate);
  const rate = num(rateSample?.value);
  const pulseSample = lastOf(raw.cardio?.pulseRate);
  const pulse = num(pulseSample?.value);
  const hrv = lastOf(raw.cardio?.hrv);
  // A packet can carry several blink samples; a quick blink that starts and
  // ends between packets would be lost if only the last sample were read.
  const blinkSamples = raw.face?.blinking ?? [];
  const blinkSample = lastOf(blinkSamples);
  const blinkHit = blinkSamples.find((sample) => sample?.detected === true);
  const blink = blinkHit !== undefined;
  const talking = lastOf(raw.face?.talking)?.detected === true;
  const expression = expressionLabel(lastOf(raw.face?.expression));

  // Confidences come from the SDK (percentages), never from optimism.
  const rateConfidence = typeof rateSample?.confidence === 'number' ? clamp01(rateSample.confidence / 100) : null;
  const breath: BreathSample = {
    chest,
    abdomen,
    rate,
    confidence: rateConfidence ?? (chest !== null || abdomen !== null ? 0.5 : 0),
  };
  const face: FaceSample = {
    present,
    blink,
    talking,
    expression,
    confidence: !present ? 0 : blinkHit?.stable === true || blinkSample?.stable === true ? 0.9 : 0.5,
  };
  const cardio: CardioSample = {
    pulse,
    hrvRmssd: num(hrv?.rmssd),
    hrvStable: hrv?.stable === true,
  };

  return { t, source, breath, face, cardio, quality };
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export interface ValidationLike {
  code: number;
  hint?: string;
}

const HINTS: Record<number, string> = {
  0: 'Ready',
  1: "I can't see you - sit in front of the camera",
  2: 'More than one face - find a quiet spot',
  3: 'Center your face in the frame',
  4: 'Move a little further from the camera',
  5: 'Too dark - add a little light',
  6: 'Too bright - tone down the light',
  7: 'Sit back so your chest is visible',
  10: 'Camera is still tuning',
  11: 'Frame rate is low - close other apps',
  12: 'Too much motion - settle in',
  13: 'Face too close',
  14: 'Face too far',
  15: 'Face too high',
  16: 'Face too low',
  17: 'Look toward the camera',
};

/** Translate a SmartSpectra validation status into presence + a user-facing quality. */
export function mapValidation(code: number, hint?: string): { present: boolean; quality: QualitySample } {
  const level: QualityLevel =
    code === 0 ? 'good' : [3, 4, 7, 10, 13, 14, 15, 16, 17].includes(code) ? 'fair' : 'poor';
  return {
    present: code !== 1,
    quality: { level, hint: HINTS[code] ?? hint ?? null },
  };
}
