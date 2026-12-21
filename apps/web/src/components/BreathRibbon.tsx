interface Props {
  history: number[];
  phase: 'inhale' | 'exhale' | 'hold';
  paused?: boolean;
  compact?: boolean;
  label?: string;
}

/** The signature element: a waterline drawn from the live breath signal. */
export function BreathRibbon({ history, phase, paused = false, compact = false, label }: Props) {
  const w = 320;
  const h = compact ? 36 : 64;
  const pad = 4;
  const pts = history.length > 1 ? history : [history[0] ?? 0.5, history[0] ?? 0.5];
  const x = (i: number) => (i / (pts.length - 1)) * (w - pad * 2) + pad;
  const y = (v: number) => h - pad - v * (h - pad * 2);
  const line = pts.map((v, i) => `${i === 0 ? 'M' : 'L'} ${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');
  const area = `${line} L ${w - pad} ${h - pad} L ${pad} ${h - pad} Z`;

  return (
    <div className={`ribbon-wrap ${paused ? 'is-paused' : ''}`}>
      <svg viewBox={`0 0 ${w} ${h}`} className="ribbon" preserveAspectRatio="none" aria-hidden="true">
        <line x1={pad} x2={w - pad} y1={h / 2} y2={h / 2} className="ribbon-baseline" />
        <path d={area} className="ribbon-fill" />
        <path d={line} className="ribbon-line" />
        <circle cx={x(pts.length - 1)} cy={y(pts[pts.length - 1] ?? 0.5)} r={3} className="ribbon-head" />
      </svg>
      <div className="ribbon-meta">
        <span className="mono-label">{label ?? (paused ? 'paused' : phase === 'hold' ? 'holding' : `breath ${phase === 'inhale' ? 'in' : 'out'}`)}</span>
      </div>
    </div>
  );
}
