import { useEffect, useMemo, useRef, useState } from 'react';
import { TideEngine, generateDemoSession } from '@tideline/signal-engine';
import { ARTICLES, type ArticleLink } from '../content/articles';
import { BreathRibbon } from './BreathRibbon';

/** Real reader content driven by the real engine - just not interactive. */
export function ReaderPreview() {
  const frames = useMemo(() => generateDemoSession({ durationMs: 60_000 }), []);
  const innerRef = useRef<HTMLDivElement | null>(null);
  const [history, setHistory] = useState<number[]>([]);
  const [phase, setPhase] = useState<'inhale' | 'exhale' | 'hold'>('hold');
  const article = ARTICLES[0]!;

  useEffect(() => {
    const engine = new TideEngine();
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let i = 0;
    let offset = 0;
    let raf = 0;
    let last = performance.now();
    let lastUi = 0;
    const loop = (now: number) => {
      const dt = Math.min(100, now - last);
      last = now;
      const frame = frames[i % frames.length]!;
      i += 1;
      const out = engine.push({ ...frame, t: now });
      offset = Math.max(0, Math.min(760, offset + out.scrollVelocity * 46 * (dt / 1000)));
      if (innerRef.current) innerRef.current.style.transform = `translateY(${-offset}px)`;
      if (now - lastUi > 110) {
        lastUi = now;
        setHistory((h) => [...h.slice(-70), out.breathLevel]);
        setPhase(out.breathPhase);
      }
      raf = requestAnimationFrame(loop);
    };
    if (!reduced) raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [frames]);

  const Link: ArticleLink = ({ children }) => <span className="tide-target is-focused">{children}</span>;

  return (
    <div className="preview-window" aria-hidden="true">
      <div className="preview-chrome">
        <span className="traffic"><i /><i /><i /></span>
        <span className="mono-label">tideline · reading</span>
        <span className="preview-chip">demo</span>
      </div>
      <div className="preview-screen">
        <div className="preview-scroll" ref={innerRef}>
          <header className="article-head preview-head">
            <p className="eyebrow">{article.kicker}</p>
            <h1>{article.title}</h1>
            <p className="article-dek">{article.dek}</p>
          </header>
          <div className="article-body">
            <article.Body Link={Link} />
          </div>
        </div>
        <div className="preview-hud">
          <BreathRibbon history={history} phase={phase} compact />
          <div className="preview-stats">
            <span><b>13</b>/min</span>
            <span><b>68</b> bpm</span>
            <span className="source-chip">demo signals</span>
          </div>
        </div>
      </div>
    </div>
  );
}
