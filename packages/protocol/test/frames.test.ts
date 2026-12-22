import { describe, expect, it } from 'vitest';
import { FRAME_HEADER_BYTES, decodeFrameHeader, encodeRgbaFrame } from '../src/frames';

describe('camera frame envelope', () => {
  it('round-trips the header and pixel count', () => {
    const width = 4;
    const height = 3;
    const rgba = new Uint8ClampedArray(width * height * 4).fill(7);
    const buffer = encodeRgbaFrame(rgba, width, height, 1234.5);
    expect(buffer.byteLength).toBe(FRAME_HEADER_BYTES + rgba.length);
    const header = decodeFrameHeader(buffer);
    expect(header).toEqual({ width, height, timestampMs: 1234.5, pixelBytes: rgba.length });
    expect(new Uint8Array(buffer, FRAME_HEADER_BYTES)[0]).toBe(7);
  });

  it('refuses a mismatched pixel buffer', () => {
    expect(() => encodeRgbaFrame(new Uint8ClampedArray(10), 4, 3, 0)).toThrow(/expected 48 bytes/);
  });

  it('rejects a truncated or inconsistent envelope', () => {
    expect(decodeFrameHeader(new Uint8Array(8))).toBeNull();
    const bad = new Uint8Array(FRAME_HEADER_BYTES + 3);
    const view = new DataView(bad.buffer);
    view.setUint32(0, 4, true);
    view.setUint32(4, 3, true);
    expect(decodeFrameHeader(bad)).toBeNull();
  });
});
