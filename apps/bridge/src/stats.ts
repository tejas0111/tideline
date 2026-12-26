import type { SignalFrame } from '@tideline/protocol';

export interface CaptureSummary {
  frames: number;
  seconds: number;
  presentRatio: number;
  blinks: number;
  smiles: number;
  breathRateMedian: number | null;
  pulseMedian: number | null;
}

const median = (xs: number[]): number | null => {
  if (xs.length === 0) return null;
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid]! : Math.round(((s[mid - 1]! + s[mid]!) / 2) * 10) / 10;
};

/**
 * Counts what the SDK actually delivered during a live capture, so a real run
 * can report measured numbers instead of estimates. Only fed live frames.
 */
export class CaptureStats {
  private frames = 0;
  private present = 0;
  private blinks = 0;
  private smiles = 0;
  private prevBlink = false;
  private prevSmile = false;
  private firstT: number | null = null;
  private lastT: number | null = null;
  private rates: number[] = [];
  private pulses: number[] = [];

  add(frame: SignalFrame): void {
    this.frames += 1;
    if (frame.face.present) this.present += 1;
    if (this.firstT === null) this.firstT = frame.t;
    this.lastT = frame.t;
    const blink = frame.face.blink === true;
    if (blink && !this.prevBlink) this.blinks += 1;
    this.prevBlink = blink;
    const smile = frame.face.expression === 'smile' || frame.face.expression === 'happy';
    if (smile && !this.prevSmile) this.smiles += 1;
    this.prevSmile = smile;
    if (typeof frame.breath.rate === 'number' && Number.isFinite(frame.breath.rate) && frame.breath.rate > 0) {
      this.rates.push(frame.breath.rate);
    }
    if (typeof frame.cardio.pulse === 'number' && Number.isFinite(frame.cardio.pulse) && frame.cardio.pulse > 0) {
      this.pulses.push(frame.cardio.pulse);
    }
  }

  summary(): CaptureSummary {
    const seconds = this.firstT !== null && this.lastT !== null ? (this.lastT - this.firstT) / 1000 : 0;
    return {
      frames: this.frames,
      seconds: Math.round(seconds * 10) / 10,
      presentRatio: this.frames ? Math.round((this.present / this.frames) * 1000) / 1000 : 0,
      blinks: this.blinks,
      smiles: this.smiles,
      breathRateMedian: median(this.rates),
      pulseMedian: median(this.pulses),
    };
  }
}
