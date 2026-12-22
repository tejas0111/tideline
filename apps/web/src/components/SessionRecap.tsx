import { useEffect, useRef, type RefObject } from 'react';
import { chartPath, type SessionSummary } from '@tideline/signal-engine';
import { formatClock } from '../lib/reading';
import { useModal } from '../lib/useModal';

interface Props {
  summary: SessionSummary;
  onDone: () => void;
  onReadAgain: () => void;
  /** Which action the breath scan is on (0 = Done, 1 = Read again, 2 = Keep chart). */
  scanIndex?: number;
  /** Lets the parent's scan trigger the download. */
  keepChartRef?: RefObject<(() => void) | null>;
}

const W = 720;
const H = 170;
const PAD = 10;

/**
 * The end-of-session artifact: your breath drew this. It is never stored -
 * only the breath levels and action times already in memory are used - and
 * downloading it is an explicit choice.
 */
export function SessionRecap({ summary, onDone, onReadAgain, scanIndex = 0, keepChartRef }: Props) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const ref = useModal<HTMLDivElement>(onReadAgain, { initialFocus: '#recap-title' });
  const d = chartPath(summary.path, W, H, PAD);
  const area = d ? `${d} L ${W - PAD} ${H - PAD} L ${PAD} ${H - PAD} Z` : '';
  const xFor = (t: number) => PAD + (summary.durationMs > 0 ? t / summary.durationMs : 0) * (W - PAD * 2);
  const marks = summary.actions.filter((a) => a.kind === 'open' || a.kind === 'back' || a.kind === 'smile');

  const download = () => {
    const svg = svgRef.current;
    if (!svg) return;
    const blob = new Blob([svg.outerHTML], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'tideline-session.svg';
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  useEffect(() => {
    if (!keepChartRef) return;
    keepChartRef.current = download;
    return () => {
      keepChartRef.current = null;
    };
  });

  const stats: Array<[string, string]> = [
    ['Reading', formatClock(summary.activeMs)],
    ['Breaths', String(summary.breaths)],
    ['Breath rate', summary.avgBreathRate ? `${summary.avgBreathRate}/min` : '--'],
    ['Opened', String(summary.opens)],
    ['Went back', String(summary.backs)],
    ['Smiles', String(summary.smiles)],
    ['Pauses', String(summary.pauses)],
  ];

  return (
    <div className="recap" role="dialog" aria-modal="true" aria-labelledby="recap-title" ref={ref} tabIndex={-1}>
      <div className="recap-inner">
        <p className="eyebrow">Session complete</p>
        <h1 id="recap-title" className="display" tabIndex={-1}>Your tide.</h1>
        <p className="lede">
          Every breath you took while reading left this line. Nothing was saved - the chart lives in this tab until you
          close it.
        </p>

        <figure className="recap-figure">
          <svg
            ref={svgRef}
            viewBox={`0 0 ${W} ${H}`}
            className="recap-chart"
            role="img"
            aria-label={`Breath chart: ${summary.breaths} breaths over ${formatClock(summary.activeMs)}, ${summary.opens} links opened, ${summary.backs} times back.`}
            preserveAspectRatio="none"
          >
            <title>Your reading tide</title>
            <line x1={PAD} x2={W - PAD} y1={H / 2} y2={H / 2} className="chart-baseline" />
            {area ? <path d={area} className="chart-fill" /> : null}
            {d ? <path d={d} className="chart-line" /> : null}
            {marks.map((m, i) => (
              <line
                key={`${m.kind}-${i}`}
                x1={xFor(m.t)}
                x2={xFor(m.t)}
                y1={PAD}
                y2={H - PAD}
                className={`chart-mark mark-${m.kind}`}
              />
            ))}
          </svg>
          <figcaption className="mono-label">
            breath over time · <span className="legend-open">link opened</span> ·{' '}
            <span className="legend-back">back / smile</span>
          </figcaption>
        </figure>

        <dl className="recap-stats">
          {stats.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>

        <div className="button-row">
          <button type="button" className={`btn primary scan-target${scanIndex === 0 ? ' is-active' : ''}`} onClick={onDone}>
            Done
          </button>
          <button type="button" className={`btn ghost scan-target${scanIndex === 1 ? ' is-active' : ''}`} onClick={onReadAgain}>
            Read again
          </button>
          <button type="button" className={`btn ghost scan-target${scanIndex === 2 ? ' is-active' : ''}`} onClick={download}>
            Keep the chart
          </button>
        </div>
        <p className="fine recap-scan-hint">Breathe out to move · blink to choose · double blink reads again</p>
        <p className="fine">The chart is generated from this session only. Saving it is your choice.</p>
      </div>
    </div>
  );
}
