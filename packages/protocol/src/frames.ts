/**
 * Binary envelope for browser-owned camera frames.
 *
 *   bytes 0..3   uint32 LE  width
 *   bytes 4..7   uint32 LE  height
 *   bytes 8..15  float64 LE timestamp (ms, monotonic)
 *   bytes 16..   RGBA pixels, width * height * 4
 *
 * Raw RGBA avoids a JPEG codec on both ends and matches SmartSpectra's
 * PixelFormat.kRGBA custom-input path exactly.
 */
export const FRAME_HEADER_BYTES = 16;

export function encodeRgbaFrame(
  rgba: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  timestampMs: number,
): ArrayBuffer {
  if (rgba.length !== width * height * 4) {
    throw new Error(`expected ${width * height * 4} bytes of RGBA, got ${rgba.length}`);
  }
  const buffer = new ArrayBuffer(FRAME_HEADER_BYTES + rgba.length);
  const view = new DataView(buffer);
  view.setUint32(0, width, true);
  view.setUint32(4, height, true);
  view.setFloat64(8, timestampMs, true);
  new Uint8Array(buffer, FRAME_HEADER_BYTES).set(rgba);
  return buffer;
}

export interface DecodedFrameHeader {
  width: number;
  height: number;
  timestampMs: number;
  pixelBytes: number;
}

export function decodeFrameHeader(buffer: ArrayBuffer | Uint8Array): DecodedFrameHeader | null {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  if (bytes.length < FRAME_HEADER_BYTES) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const width = view.getUint32(0, true);
  const height = view.getUint32(4, true);
  const timestampMs = view.getFloat64(8, true);
  const pixelBytes = bytes.length - FRAME_HEADER_BYTES;
  if (width === 0 || height === 0 || pixelBytes !== width * height * 4) return null;
  return { width, height, timestampMs, pixelBytes };
}
