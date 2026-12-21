export function WaveMark({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 20" className={className} aria-hidden="true" focusable="false">
      <path d="M1 14c5-7 9-7 14 0s10 7 15 0 8-4 9-2" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="33" cy="6" r="2.4" className="wave-mark-sun" />
    </svg>
  );
}

export function Wordmark({ small = false }: { small?: boolean }) {
  return (
    <span className={`wordmark ${small ? 'wordmark-small' : ''}`}>
      <WaveMark className="wordmark-mark" />
      <span>Tideline</span>
    </span>
  );
}
