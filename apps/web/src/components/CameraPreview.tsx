interface Props {
  stream: MediaStream | null;
}

/** A local self-view so the reader can see their own framing. Never recorded. */
export function CameraPreview({ stream }: Props) {
  if (!stream) return null;
  return (
    <figure className="camera-preview" aria-label="Camera preview">
      <video
        autoPlay
        muted
        playsInline
        ref={(el) => {
          if (el && el.srcObject !== stream) el.srcObject = stream;
        }}
      />
      <figcaption className="mono-label">camera on · stays local</figcaption>
    </figure>
  );
}
