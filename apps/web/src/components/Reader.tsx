import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { SignalFrame } from '@tideline/protocol';
import { TideEngine, dwellCommitReady, dwellStep, pickFocusTarget, summarizeSession, type Calibration, type SessionAction, type SessionPoint, type SessionSummary, type TideEvent } from '@tideline/signal-engine';
import { ARTICLES, articleById, type Article } from '../content/articles';
import { useSignalStream, type SourceMode } from '../lib/useSignalStream';
import {
  advanceStep,
  chunkText,
  clamp,
  cycleIndex,
  focusBand,
  loadSettings,
  readingProgress,
  saveSettings,
  type ReaderSettings,
} from '../lib/reading';
import { useSheetScan } from '../lib/useSheetScan';
import { inlineSegments, parseCustomText } from '../lib/customDoc';
import { Hud, type HudState } from './Hud';
import { CameraPreview } from './CameraPreview';
import { SettingsSheet } from './SettingsSheet';
import { AddTextSheet } from './AddTextSheet';
import { SignalsPanel } from './SignalsPanel';
import { SessionRecap } from './SessionRecap';
import { useModal } from '../lib/useModal';
import { Wordmark } from './Wordmark';

/** The pause menu is a dialog too: focused on open, Tab trapped, Escape resumes. */
interface MenuItem {
  label: string;
  action: () => void;
}

function PauseMenu({
  index,
  onIndex,
  items,
  onClose,
}: {
  index: number;
  onIndex: (i: number) => void;
  items: MenuItem[];
  onClose: () => void;
}) {
  const ref = useModal<HTMLDivElement>(onClose);
  return (
    <div ref={ref} tabIndex={-1} className="pause-menu" role="menu" aria-label="Session controls">
      {items.map((item, i) => (
        <button
          key={item.label}
          type="button"
          role="menuitem"
          className={`pause-item${index === i ? ' is-active' : ''}`}
          onClick={item.action}
          onMouseEnter={() => onIndex(i)}
        >
          <span className="mono-label">{String(i + 1).padStart(2, '0')}</span>
          <span>{item.label}</span>
        </button>
      ))}
      <p className="fine">Breathe out to move · blink to choose · double blink to resume</p>
    </div>
  );
}

const MAX_LINES_PER_SECOND = 4;

interface LineLock {
  step: number;
  target: number;
  current: number;
  phase: number;
}

const NavContext = createContext<(articleId: string) => void>(() => {});

/** Stable link component: never re-created, so the article DOM never remounts. */
function TideLink({ children, articleId, href }: { children: ReactNode; articleId?: string; href?: string }) {
  const navigate = useContext(NavContext);
  if (articleId) {
    return (
      <a
        className="tide-target"
        data-tide-target
        href="#/read"
        onClick={(e) => {
          e.preventDefault();
          navigate(articleId);
        }}
      >
        {children}
      </a>
    );
  }
  return (
    <a className="tide-target" data-tide-target href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}


interface Props {
  mode: SourceMode;
  calibration: Calibration;
  onEnd: () => void;
  onSwitchToDemo: () => void;
}

const initialHud: HudState = {
  level: 0.5,
  phase: 'hold',
  history: [],
  paused: false,
  present: true,
  quality: { level: 'unknown', hint: null },
  pulse: null,
  breathRate: null,
  elapsedMs: 0,
  progress: 0,
  source: 'demo',
  diagnostics: {
    slope: 0,
    targetVelocity: 0,
    deepInhaleMs: 0,
    blinkActive: false,
    lastBlinkMs: null,
    smileFrames: 0,
    gate: 'ok',
  },
  fps: 0,
  dwell: 0,
  armed: false,
  rewinding: false,
  message: null,
};

export function Reader({ mode, calibration, onEnd, onSwitchToDemo }: Props) {
  const [stack, setStack] = useState<string[]>(['quiet-channel']);
  const [forward, setForward] = useState<Array<{ id: string; top: number }>>([]);
  const forwardRef = useRef(forward);
  forwardRef.current = forward;
  const stackRef = useRef(stack);
  stackRef.current = stack;
  const [customArticles, setCustomArticles] = useState<Article[]>([]);
  const [addOpen, setAddOpen] = useState(false);
  const articleId = stack[stack.length - 1]!;
  const article = [...ARTICLES, ...customArticles].find((a) => a.id === articleId) ?? ARTICLES[0]!;
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<TideEngine | null>(null);
  const latestRef = useRef<SignalFrame | null>(null);
  const startRef = useRef(performance.now());
  const historyRef = useRef<number[]>([]);
  const focusedRef = useRef<string | null>(null);
  const focusedElRef = useRef<HTMLElement | null>(null);
  const dwell = useRef(0);
  const armed = useRef(false);
  const armedSince = useRef<number | null>(null);
  const lastDwellToast = useRef(0);
  const lastCommitAt = useRef(0);
  const [paused, setPaused] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settings, setSettings] = useState<ReaderSettings>(() => loadSettings());
  const [listening, setListening] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastRef = useRef<string | null>(null);
  toastRef.current = toast;
  const [hud, setHud] = useState<HudState>(initialHud);
  const keyVelocity = useRef(0);
  const lastHud = useRef(0);
  const lastFocus = useRef(0);
  const line = useRef<LineLock>({ step: 30, target: 0, current: 0, phase: 0 });
  const fps = useRef(0);
  const fpsFrames = useRef(0);
  const fpsAt = useRef(0);
  const [signalsOpen, setSignalsOpen] = useState(false);
  const sessionPoints = useRef<SessionPoint[]>([]);
  const sessionActions = useRef<SessionAction[]>([]);
  const lastPointAt = useRef(0);
  const prevPaused = useRef(false);
  const [recap, setRecap] = useState<SessionSummary | null>(null);
  const [recapIndex, setRecapIndex] = useState(0);
  const keepChart = useRef<(() => void) | null>(null);
  const recapOpenRef = useRef(false);
  recapOpenRef.current = recap !== null;
  const signalsOpenRef = useRef(false);
  signalsOpenRef.current = signalsOpen;
  const sheetOpenRef = useRef(false);
  sheetOpenRef.current = settingsOpen || addOpen || signalsOpen;
  const suppressBlinkUntil = useRef(0);
  const [waiting, setWaiting] = useState(false);
  const [menuIndex, setMenuIndex] = useState(0);
  const menuOpenRef = useRef(false);
  const modalOpenRef = useRef(false);
  modalOpenRef.current = settingsOpen || signalsOpen || addOpen || recap !== null;
  const prevPhase = useRef<'inhale' | 'exhale' | 'hold'>('hold');

  const record = useCallback((kind: SessionAction['kind']) => {
    sessionActions.current.push({ t: performance.now() - startRef.current, kind });
  }, []);

  const openRecap = useCallback(() => {
    window.speechSynthesis?.cancel();
    setListening(false);
    setRecapIndex(0);
    setRecap(summarizeSession(sessionPoints.current, sessionActions.current));
  }, []);

  const resetSession = useCallback(() => {
    sessionPoints.current = [];
    sessionActions.current = [];
    prevPaused.current = false;
    lastPointAt.current = 0;
    startRef.current = performance.now();
    engineRef.current?.setPaused(false);
    dwell.current = 0;
    armed.current = false;
    armedSince.current = null;
    setRecap(null);
    setStack(['quiet-channel']);
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
    line.current = { ...line.current, target: 0, current: 0, phase: 0 };
  }, []);

  const stream = useSignalStream(mode, (f) => {
    latestRef.current = f;
    lastFrameAt.current = performance.now();
  }, { camera: mode === 'live' });
  const streamLive = useRef(false);
  streamLive.current = stream.live;
  const streamRecorded = useRef(false);
  streamRecorded.current = stream.recorded;
  const lastFrameAt = useRef(0);
  const positions = useRef<Record<string, number>>({});
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const articleIdRef = useRef(articleId);
  articleIdRef.current = articleId;

  // (Re)build the engine when calibration or input settings change.
  useEffect(() => {
    const engine = new TideEngine({ sensitivity: settings.sensitivity, invert: settings.invert, pauseAfterAwayMs: 2500, resumeAfterPresentMs: 300 });
    engine.setCalibration(calibration);
    engineRef.current = engine;
    historyRef.current = [];
    startRef.current = performance.now();
  }, [calibration, settings.sensitivity, settings.invert]);

  useEffect(() => saveSettings(settings), [settings]);

  const showToast = useCallback((message: string) => setToast(message), []);

  const navigateArticle = useCallback((id: string) => {
    record('open');
    if (scrollRef.current) positions.current[articleIdRef.current] = scrollRef.current.scrollTop;
    setForward([]);
    setStack((s) => [...s, id]);
  }, [record]);

  const goBack = useCallback(() => {
    if (stackRef.current.length <= 1) {
      showToast('This is the first page');
      return;
    }
    const top = scrollRef.current?.scrollTop ?? 0;
    const cur = articleIdRef.current;
    positions.current[cur] = top;
    setForward((f) => [...f, { id: cur, top }]);
    setStack((s) => s.slice(0, -1));
  }, [showToast]);

  const goForward = useCallback(() => {
    const next = forwardRef.current[forwardRef.current.length - 1];
    if (!next) {
      showToast('Nothing to go forward to');
      return;
    }
    positions.current[next.id] = next.top;
    setForward((f) => f.slice(0, -1));
    setStack((s) => [...s, next.id]);
  }, [showToast]);

  const titleOf = (id: string) => [...ARTICLES, ...customArticles].find((a) => a.id === id)?.title ?? id;

  const activateFocused = useCallback((requireDwell = true) => {
    const id = focusedRef.current;
    if (!id) return;
    if (requireDwell && dwell.current < 1) {
      if (performance.now() - lastDwellToast.current > 2500) {
        lastDwellToast.current = performance.now();
        showToast('Hold steady - the ring is still filling');
      }
      return;
    }
    const el =
      focusedElRef.current ?? document.querySelector<HTMLElement>(`[data-tide-id="${CSS.escape(id)}"]`);
    if (el) {
      if (performance.now() - lastCommitAt.current < 900) return;
      lastCommitAt.current = performance.now();
      el.click();
      showToast('Opened');
    }
  }, [showToast]);

  const togglePause = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.setPaused(!engine.paused);
  }, []);

  // Local, browser-provided speech: no network, no model, no data leaves.
  const toggleListen = useCallback(() => {
    const synth = window.speechSynthesis;
    if (!synth) {
      showToast('This browser cannot speak');
      return;
    }
    if (listening) {
      synth.cancel();
      setListening(false);
      return;
    }
    const body = scrollRef.current?.querySelector('.article-body')?.textContent ?? '';
    const chunks = chunkText(body, 220);
    if (chunks.length === 0) return;
    synth.cancel();
    for (const chunk of chunks) {
      const utterance = new SpeechSynthesisUtterance(chunk);
      utterance.lang = 'en-US';
      utterance.rate = 1;
      synth.speak(utterance);
    }
    setListening(true);
    showToast('Reading aloud - Listen again to stop');
  }, [listening, showToast]);

  useEffect(() => {
    const synth = window.speechSynthesis;
    if (!synth) return;
    if (paused) synth.pause();
    else synth.resume();
  }, [paused]);

  useEffect(() => () => window.speechSynthesis?.cancel(), []);

  const addText = useCallback(
    (text: string) => {
      const { title, blocks } = parseCustomText(text);
      if (blocks.length === 0) return;
      const words = text.trim().split(/\s+/).length;
      const id = `custom-${Date.now()}`;
      const article: Article = {
        id,
        kicker: 'Your text',
        title,
        dek: `${blocks[1]?.text ?? blocks[0]!.text}`.slice(0, 90),
        minutes: Math.max(1, Math.round(words / 200)),
        Body: () => (
          <>
            {blocks.map((block, i) =>
              block.kind === 'h2' ? (
                <h2 key={i}>{block.text}</h2>
              ) : (
                <p key={i}>
                  {inlineSegments(block.text).map((seg, j) =>
                    seg.href ? (
                      // Links stay real reading targets: the ring can focus them and a blink opens them.
                      <a key={j} className="tide-target" data-tide-target href={seg.href} target="_blank" rel="noopener noreferrer">
                        {seg.text}
                      </a>
                    ) : (
                      <span key={j}>{seg.text}</span>
                    ),
                  )}
                </p>
              ),
            )}
          </>
        ),
      };
      setCustomArticles((c) => [...c, article]);
      setAddOpen(false);
      navigateArticle(id);
    },
    [navigateArticle],
  );

  const menuOpen = paused && hud.present && !settingsOpen && recap === null && !waiting;
  menuOpenRef.current = menuOpen;

  const menuItems: MenuItem[] = [
    { label: 'Resume reading', action: togglePause },
    {
      // Close the menu first so two dialogs never stack; the sheet is dwellable.
      label: 'Reading settings',
      action: () => {
        togglePause();
        setSettingsOpen(true);
      },
    },
    {
      label: 'Signal detail',
      action: () => {
        togglePause();
        setSignalsOpen(true);
      },
    },
    { label: 'End session', action: openRecap },
  ];
  const menuItemsRef = useRef(menuItems);
  menuItemsRef.current = menuItems;

  // When a sheet is open, breath drives its own scan: exhale moves, blink picks.
  useSheetScan({
    active: sheetOpenRef.current && !paused && !recap && !menuOpen,
    frameRef: latestRef,
    dwellMs: settings.dwellMs,
    dwellOnly: settings.dwellOnly,
    reduceMotion: settings.reduceMotion,
    onCommit: () => {
      suppressBlinkUntil.current = performance.now() + 900;
    },
  });

  const menuArmedAt = useRef(0);
  useEffect(() => {
    if (menuOpen) menuArmedAt.current = performance.now();
  }, [menuOpen]);

  const chooseRecap = useCallback(() => {
    if (recapIndex === 0) onEnd();
    else if (recapIndex === 1) resetSession();
    else keepChart.current?.();
  }, [onEnd, recapIndex, resetSession]);

  const chooseMenu = useCallback(() => {
    // A blink right after the selection moves is probably a reflex.
    if (performance.now() - menuArmedAt.current < 800) {
      showToast('Hold on - the menu is settling');
      return;
    }
    menuItemsRef.current[menuIndex]?.action();
  }, [menuIndex, showToast]);

  const handleEvent = useCallback(
    (ev: TideEvent) => {
      switch (ev.type) {
        case 'blink':
          // A blink that just committed a sheet control must not also act on
          // the article a moment later.
          if (performance.now() < suppressBlinkUntil.current) break;
          if (recapOpenRef.current) {
            if (ev.kind === 'single') chooseRecap();
            else if (ev.kind === 'double') resetSession();
            break;
          }
          if (ev.kind === 'single' && menuOpenRef.current) {
            chooseMenu();
            break;
          }
          if (ev.kind === 'double' && menuOpenRef.current) {
            togglePause();
            break;
          }
          // A sheet owns the screen: its buttons are for hands or the menu.
          if (modalOpenRef.current) break;
          // While paused, only the long blink (resume) is honored from face
          // signals. Keyboard shortcuts still work - they are deliberate.
          if (ev.kind !== 'long' && engineRef.current?.paused) break;
          if (ev.kind === 'double' && !settingsRef.current.undoGestures) break;
          if (ev.kind === 'single') activateFocused();
          else if (ev.kind === 'double') {
            record('back');
            goBack();
          } else togglePause();
          break;
        case 'smile':
          if (modalOpenRef.current || menuOpenRef.current) break;
          if (!settingsRef.current.undoGestures) break;
          record('smile');
          goBack();
          break;
        case 'pause':
          if (ev.reason === 'lookAway') showToast("Take your time - I'll wait.");
          break;
        case 'resume':
          showToast('Reading again');
          break;
        case 'break':
          showToast('Twenty minutes in. Look away and let your eyes rest.');
          break;
      }
    },
    [activateFocused, chooseMenu, goBack, onEnd, recapIndex, resetSession, showToast, togglePause],
  );

  // Latest callbacks for the animation loop, without restarting it.
  const api = useRef({ handleEvent, activateFocused, goBack, goForward, togglePause });
  useEffect(() => {
    api.current = { handleEvent, activateFocused, goBack, goForward, togglePause };
  });

  // Line-lock: measure the article's real line height and restore its place.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const y = positions.current[articleId] ?? 0;
    el.scrollTop = y;
    const p = el.querySelector('.article-body p');
    const lh = p ? parseFloat(getComputedStyle(p).lineHeight) : 30;
    line.current = { step: Number.isFinite(lh) && lh > 4 ? lh : 30, target: y, current: y, phase: 0 };
    focusedRef.current = null;
  }, [articleId]);

  // The loop: one engine step per animation frame, scroll applied to the DOM.
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(120, now - last);
      last = now;
      const engine = engineRef.current;
      const frame = latestRef.current;
      const el = scrollRef.current;
      // Independent of whether a frame ever arrived: never leave a dead screen.
      const noSignalYet = frame === null && now - startRef.current > 2500;
      setWaiting((prev) => (prev === noSignalYet ? prev : noSignalYet));
      if (engine && frame) {
        const stale = now - lastFrameAt.current > 600;
        // A gap in frames (camera still starting, bridge reconnecting) is an
        // unknown signal, not proof the reader looked away: gate actions with
        // a poor quality reading instead of starting the "I'll wait" pause.
        const safeFrame = stale
          ? {
              ...frame,
              face: { ...frame.face, blink: false, talking: false },
              quality: { level: 'poor' as const, hint: 'Signal lost - check the camera or bridge' },
            }
          : frame;
        const out = engine.push({ ...safeFrame, t: now - startRef.current });
        const exhaleDone = prevPhase.current === 'exhale' && out.breathPhase !== 'exhale';
        // In a scan menu, one completed exhale moves the choice.
        if (exhaleDone) {
          if (menuOpenRef.current) {
            setMenuIndex((i) => (i + 1) % menuItemsRef.current.length);
            menuArmedAt.current = now;
          }
          else if (recapOpenRef.current) setRecapIndex((i) => cycleIndex(i, 3));
        }
        prevPhase.current = out.breathPhase;
        const velocity = keyVelocity.current !== 0 ? keyVelocity.current : out.scrollVelocity;
        // Breath-aware dwell: the ring must be held steady before a blink counts.
        // While a sheet is open it owns the gestures - the article stays inert.
        const sheetOpen = sheetOpenRef.current;
        const stable =
          !sheetOpen && focusedRef.current !== null && !out.paused && out.facePresent && out.quality.level !== 'poor';
        // Once armed, the ring stays armed until the blink, a focus change or a
        // lost signal - so the blink window is not a race against the breath.
        // Only real scrolling counts as motion; the gentle glide of reading does not.
        dwell.current =
          stable && armed.current
            ? 1
            : dwellStep(dwell.current, dt, { stable, phase: out.breathPhase, moving: Math.abs(out.scrollVelocity) > 0.35 }, { fillMs: settingsRef.current.dwellMs });
        const focusedEl = focusedRef.current
          ? document.querySelector<HTMLElement>(`[data-tide-id="${CSS.escape(focusedRef.current)}"]`)
          : null;
        if (focusedEl) {
          focusedEl.style.setProperty('--dwell', dwell.current.toFixed(3));
          const isArmed = dwell.current >= 1;
          if (isArmed !== armed.current) {
            armed.current = isArmed;
            focusedEl.classList.toggle('is-armed', isArmed);
          }
        }
        if (armed.current) {
          if (armedSince.current === null) armedSince.current = now;
        } else {
          armedSince.current = null;
        }
        if (
          !sheetOpen &&
          focusedRef.current !== null &&
          dwellCommitReady(dwell.current, armedSince.current ? now - armedSince.current : 0, settingsRef.current.dwellOnly)
        ) {
          armedSince.current = null;
          dwell.current = 0;
          armed.current = false;
          focusedEl?.classList.remove('is-armed');
          focusedEl?.style.setProperty('--dwell', '0');
          activateFocused(false);
        }
        if (el && !sheetOpen) {
          const L = line.current;
          const max = el.scrollHeight - el.clientHeight;
          // A manual scroll (wheel, trackpad, scrollbar) takes over.
          if (Math.abs(el.scrollTop - L.current) > 2) {
            L.current = el.scrollTop;
            L.target = el.scrollTop;
            L.phase = 0;
          }
          if (!out.paused && settingsRef.current.scrollMode === 'step' && keyVelocity.current === 0) {
            // One nudge per completed exhale: rest between breaths.
            if (exhaleDone) L.target = advanceStep(L.target, max, L.step);
          } else if (!out.paused && Math.abs(velocity) > 0.001) {
            L.phase += velocity * (dt / 1000) * MAX_LINES_PER_SECOND;
            while (L.phase >= 1) {
              L.target += L.step;
              L.phase -= 1;
            }
            while (L.phase <= -1) {
              L.target -= L.step;
              L.phase += 1;
            }
            L.target = clamp(L.target, 0, max);
          }
          const ease = settingsRef.current.reduceMotion ? 1 : 1 - Math.exp(-dt / 110);
          L.current += (L.target - L.current) * ease;
          if (Math.abs(L.target - L.current) < 0.5) L.current = L.target;
          el.scrollTop = L.current;
        }
        historyRef.current.push(out.breathLevel);
        if (historyRef.current.length > 90) historyRef.current.shift();
        if (now - lastPointAt.current > 200) {
          lastPointAt.current = now;
          sessionPoints.current.push({ t: out.t, level: out.breathLevel });
        }
        if (out.paused !== prevPaused.current) {
          prevPaused.current = out.paused;
          sessionActions.current.push({ t: out.t, kind: out.paused ? 'pause' : 'resume' });
        }
        fpsFrames.current += 1;
        if (now - fpsAt.current >= 1000) {
          fps.current = Math.round((fpsFrames.current * 1000) / (now - fpsAt.current));
          fpsFrames.current = 0;
          fpsAt.current = now;
        }
        for (const ev of out.events) api.current.handleEvent(ev);

        if (sheetOpenRef.current) {
          // The open sheet has its own breath scan (useSheetScan); the article
          // ring must not compete with it.
          if (focusedRef.current !== null) {
            el?.querySelectorAll<HTMLElement>('.is-focused').forEach((node) => {
              node.classList.remove('is-focused', 'is-armed');
              node.style.setProperty('--dwell', '0');
            });
            focusedRef.current = null;
            focusedElRef.current = null;
            armed.current = false;
            dwell.current = 0;
          }
        } else if (now - lastFocus.current > 120 && el) {
          lastFocus.current = now;
          const band = focusBand(el.getBoundingClientRect());
          const els = Array.from(el.querySelectorAll<HTMLElement>('[data-tide-target]'));
          els.forEach((node, index) => {
            node.dataset.tideId = `${articleId}-${index}`;
          });
          const targets = els.map((node) => {
            const r = node.getBoundingClientRect();
            return { id: node.dataset.tideId ?? '', top: r.top, height: r.height };
          });
          const next = pickFocusTarget(targets, band, focusedRef.current, 70);
          if (next !== focusedRef.current) {
            els.forEach((node) => {
              node.classList.toggle('is-focused', node.dataset.tideId === next);
              node.classList.remove('is-armed');
              node.style.setProperty('--dwell', '0');
            });
            armed.current = false;
            dwell.current = 0;
            focusedRef.current = next;
            focusedElRef.current = els.find((node) => node.dataset.tideId === next) ?? null;
          }
        }

        if (now - lastHud.current > 120) {
          lastHud.current = now;
          setHud({
            level: out.breathLevel,
            phase: out.breathPhase,
            history: [...historyRef.current],
            paused: out.paused,
            present: out.facePresent,
            quality: out.quality,
            pulse: frame.cardio.pulse,
            breathRate: frame.breath.rate,
            elapsedMs: now - startRef.current,
            progress: el ? readingProgress(el.scrollTop, el.scrollHeight, el.clientHeight) : 0,
            source: mode === 'live' && streamRecorded.current ? 'recorded' : mode === 'live' && streamLive.current ? 'live' : 'demo',
            diagnostics: out.diagnostics,
            fps: fps.current,
            dwell: dwell.current,
            armed: focusedRef.current !== null && armed.current,
            rewinding: out.scrollVelocity < -0.02,
            message: toastRef.current,
          });
          setPaused(out.paused);
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [mode]);

  // Keyboard fallback: the same actions, without a camera.
  useEffect(() => {
    const isTyping = (target: EventTarget | null) =>
      target instanceof HTMLElement && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
    const onDown = (e: KeyboardEvent) => {
      if (isTyping(e.target)) return;
      if (recapOpenRef.current) {
        if (e.code === 'ArrowDown') {
          setRecapIndex((i) => (i + 1) % 3);
          e.preventDefault();
          return;
        }
        if (e.code === 'ArrowUp') {
          setRecapIndex((i) => (i + 2) % 3);
          e.preventDefault();
          return;
        }
        if (e.code === 'Space') {
          chooseRecap();
          e.preventDefault();
          return;
        }
        if (e.code === 'Escape') {
          resetSession();
          return;
        }
      }
      // The signal panel is a read-only sheet: its own shortcut closes it,
      // even though dialogs otherwise own their keys.
      if (e.code === 'KeyD' && signalsOpenRef.current) {
        setSignalsOpen(false);
        e.preventDefault();
        return;
      }
      if (modalOpenRef.current) return; // dialogs own their keys
      switch (e.code) {
        case 'ArrowDown':
          if (menuOpenRef.current) {
            setMenuIndex((i) => (i + 1) % menuItemsRef.current.length);
            menuArmedAt.current = performance.now();
            e.preventDefault();
            break;
          }
          keyVelocity.current = 0.8;
          e.preventDefault();
          break;
        case 'ArrowUp':
          if (menuOpenRef.current) {
            const n = menuItemsRef.current.length;
            setMenuIndex((i) => (i - 1 + n) % n);
            menuArmedAt.current = performance.now();
            e.preventDefault();
            break;
          }
          keyVelocity.current = -0.6;
          e.preventDefault();
          break;
        case 'Space': {
          if (menuOpenRef.current) {
            chooseMenu();
            e.preventDefault();
            break;
          }
          const active = document.activeElement;
          const isControl =
            active instanceof HTMLElement && ['BUTTON', 'A', 'INPUT', 'TEXTAREA', 'SELECT'].includes(active.tagName);
          // A focused control owns Space; only the reading surface uses it as a blink.
          if (isControl) return;
          api.current.activateFocused(false);
          e.preventDefault();
          break;
        }
        case 'KeyB':
          record('back');
          api.current.goBack();
          break;
        case 'KeyF':
          api.current.goForward();
          break;
        case 'KeyS':
          record('smile');
          api.current.goBack();
          break;
        case 'KeyP':
          api.current.togglePause();
          break;
        case 'KeyD':
          setSignalsOpen((v) => !v);
          break;
        case 'Escape':
          if (menuOpenRef.current) {
            togglePause();
            break;
          }
          openRecap();
          break;
      }
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowDown' || e.code === 'ArrowUp') keyVelocity.current = 0;
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [onEnd, openRecap, record, chooseMenu, chooseRecap]);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(id);
  }, [toast]);

  useEffect(() => {
    setToast('Breathe out to move · blink to open · deep inhale pulls back');
  }, []);

  const qualityHint = hud.present && hud.quality.level !== 'good' ? hud.quality.hint : null;
  const [howtoOpen, setHowtoOpen] = useState<boolean>(() => {
    try {
      return localStorage.getItem('tideline.howto.v1') !== 'seen';
    } catch {
      return true;
    }
  });

  return (
    <div className={`reader${settings.reduceMotion ? ' reduce-motion' : ''}${settings.highContrast ? ' high-contrast' : ''}`} style={{ ['--reader-scale' as string]: settings.textScale }}>
      <header className="reader-top">
        <a className="reader-home" href="#/" aria-label="Tideline home">
          <Wordmark small />
        </a>
        <span className="mono-label reader-kicker">{article.kicker}</span>
        <div className="reader-top-actions">
          {mode === 'live' && stream.camera.state === 'active' ? (
            // The camera can be on while the bridge replays: label the signal,
            // not just the hardware.
            <span className={`source-chip ${hud.source === 'live' ? 'live' : hud.source === 'recorded' ? 'recorded' : 'demo'}`}>
              {hud.source === 'live'
                ? 'camera on'
                : hud.source === 'recorded'
                  ? 'recorded session'
                  : 'camera on · demo signal'}
            </span>
          ) : null}
          <button type="button" className="icon-button" onClick={togglePause} aria-pressed={paused}>
            {paused ? 'Resume' : 'Pause'}
          </button>
          <button type="button" className="icon-button" onClick={toggleListen} aria-pressed={listening}>
            {listening ? 'Stop' : 'Listen'}
          </button>
          <button type="button" className="icon-button" onClick={() => setSignalsOpen(true)}>
            Signals
          </button>
          <button type="button" className="icon-button" onClick={() => setAddOpen(true)}>
            Add text
          </button>
          <button type="button" className="icon-button" onClick={() => setSettingsOpen(true)}>
            Settings
          </button>
          <button type="button" className="icon-button quiet" onClick={openRecap}>
            End
          </button>
        </div>
      </header>

      <details
        className="reader-howto"
        open={howtoOpen}
        onToggle={(e) => {
          const open = (e.currentTarget as HTMLDetailsElement).open;
          setHowtoOpen(open);
          if (!open) {
            try {
              localStorage.setItem('tideline.howto.v1', 'seen');
            } catch {
              // storage is optional
            }
          }
        }}
      >
        <summary>How to control the page</summary>
        <ul>
          <li><strong>Scroll down:</strong> breathe out - deeper is faster. Breathe in or hold and the page stops. A deep breath held in pulls back.</li>
          <li><strong>Open a link:</strong> the link nearest the middle of the page gets the ring. Keep your breath steady until the ring is full, then blink.</li>
          <li><strong>Pause:</strong> look away from the camera, or press <kbd>P</kbd>.</li>
          <li><strong>Keyboard:</strong> <kbd>&darr;</kbd>/<kbd>&uarr;</kbd> breath, <kbd>Space</kbd> open, <kbd>B</kbd>/<kbd>F</kbd> back/forward, <kbd>D</kbd> signal detail, <kbd>Esc</kbd> end session.</li>
        </ul>
      </details>

      {mode === 'live' && stream.message && !stream.live ? (
        <div className="signal-banner" role="status">
          <span>{stream.message}</span>
          <button type="button" className="btn tiny" onClick={onSwitchToDemo}>
            Use demo signals
          </button>
        </div>
      ) : null}

      {mode === 'live' && stream.camera.state !== 'active' && stream.camera.message ? (
        <div className="signal-banner" role="status">
          <span>{stream.camera.message}</span>
        </div>
      ) : null}

      <div className="reader-scroll" ref={scrollRef} tabIndex={0} aria-label={`Reading: ${article.title}`}>
        <NavContext.Provider value={navigateArticle}>
        <article className="reader-article">
          {forward.length > 0 ? (
            <button type="button" className="forward-chip tide-target" data-tide-target onClick={goForward}>
              <span className="mono-label">Forward</span>
              <span>{titleOf(forward[forward.length - 1]!.id)}</span>
            </button>
          ) : null}
          <header className="article-head">
            <p className="eyebrow">{article.kicker}</p>
            <h1>{article.title}</h1>
            <p className="article-dek">{article.dek}</p>
            <p className="mono-label">{article.minutes} min · breathe to scroll · blink to open</p>
          </header>
          <div className="article-body">
            <article.Body Link={TideLink} />
          </div>
          <footer className="article-end">
            <span className="mono-label">End of article</span>
            <a
              className="tide-target"
              data-tide-target
              href="#/read"
              onClick={(e) => {
                e.preventDefault();
                navigateArticle('quiet-channel');
              }}
            >
              Back to the first page
            </a>
          </footer>
        </article>
        </NavContext.Provider>
      </div>

      {qualityHint ? (
        <div className="quality-banner" role="status">
          <span className={`dot quality-${hud.quality.level === 'poor' ? 'bad' : 'warn'}`} aria-hidden="true" />
          {qualityHint}
        </div>
      ) : null}

      {paused && !settingsOpen ? (
        <div className="pause-veil" role="dialog" aria-modal="true" aria-labelledby="pause-title">
          <p className="eyebrow">{hud.present ? 'Paused' : 'Waiting for you'}</p>
          <h2 id="pause-title" className="display">{hud.present ? 'Take a breath.' : "I'll wait."}</h2>
          <p aria-live="polite">
            {hud.present
              ? 'Reading is paused. Press P or the button below to continue.'
              : 'Come back into the frame and I will pick up where you left off.'}
          </p>
          {hud.present ? (
            <PauseMenu index={menuIndex} onIndex={setMenuIndex} items={menuItems} onClose={togglePause} />
          ) : null}
        </div>
      ) : null}

      {waiting && !paused && !recap ? (
        <div className="pause-veil" role="dialog" aria-modal="true" aria-labelledby="waiting-title">
          <p className="eyebrow">No signals yet</p>
          <h2 id="waiting-title" className="display">Waiting for a signal.</h2>
          <p aria-live="polite">
            {mode === 'live'
              ? 'The bridge is connected but no signal has arrived yet. The camera stays on only while the bridge is connected.'
              : 'The demo stream has not started.'}
          </p>
          <div className="button-row" style={{ justifyContent: 'center' }}>
            <button type="button" className="btn primary tide-target" data-tide-target onClick={onSwitchToDemo} autoFocus>
              Use demo signals
            </button>
            <button type="button" className="btn ghost tide-target" data-tide-target onClick={openRecap}>
              End session
            </button>
          </div>
        </div>
      ) : null}

      {toast ? <span className="sr-only" role="status">{toast}</span> : null}

      {mode === 'live' && stream.preview ? (
        <div className="reader-selfview">
          <CameraPreview stream={stream.preview} />
        </div>
      ) : null}

      <Hud hud={hud} />

      {settingsOpen ? (
        <SettingsSheet
          settings={settings}
          onChange={setSettings}
          onClose={() => setSettingsOpen(false)}
        />
      ) : null}

      {addOpen ? <AddTextSheet onSubmit={addText} onClose={() => setAddOpen(false)} /> : null}
      {signalsOpen ? <SignalsPanel hud={hud} onClose={() => setSignalsOpen(false)} /> : null}
      {recap ? <SessionRecap summary={recap} onDone={onEnd} onReadAgain={resetSession} scanIndex={recapIndex} keepChartRef={keepChart} /> : null}
    </div>
  );
}
