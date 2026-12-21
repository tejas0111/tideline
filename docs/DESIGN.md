# Tideline — visual direction (DESIGN.md)

## Concept

**"A quiet instrument for the body."** Tideline should feel like a well-made reading lamp, not a medical device and not an AI dashboard. The visual metaphor is a shoreline: breath comes in waves, the page is a tide line, progress leaves a mark. Editorial, warm, legible, calm.

## Direction

- **Warm paper, deep ink, one water color.** Light theme only in v1 (plus a high-contrast mode). No gradients-on-white, no glassmorphism, no stock illustrations.
- **The page is the product.** Large type, generous measure, few chrome elements. Controls live at the edges and get out of the way while reading.
- **Data is drawn, not decorated.** The breath ribbon and dwell ring are functional instruments, like a tuner or a metronome.

## Palette

| Token | Hex | Use |
| --- | --- | --- |
| `--paper` | `#F3EFE6` | Background |
| `--paper-deep` | `#E8E1D3` | Cards, wells |
| `--ink` | `#191B1E` | Primary text |
| `--ink-soft` | `#55554F` | Secondary text |
| `--tide` | `#12525E` | Primary accent, focus ring |
| `--tide-bright` | `#2C7C86` | Active signal |
| `--foam` | `#DCE9E4` | Focused target fill |
| `--ember` | `#B4472C` | Warnings / errors |
| `--sand` | `#C9B99E` | Rules, hairlines |

Contrast: ink on paper = 14.8:1; tide on paper = 7.2:1; ink-soft on paper = 6.1:1. All AA or better.

## Type pairing

- **Display serif:** Fraunces (variable, 72pt optical) for headlines and the wordmark. Slightly softened, human, editorial.
- **Reading serif:** Newsreader for article body (18–22px, 1.65 line height, max 62ch). Built for long reading.
- **UI mono:** IBM Plex Mono for numbers, signal labels, keyboard hints, and the HUD. Small caps, tracked +0.06em.
- Scale: 0.75 / 0.875 / 1 / 1.25 / 1.5 / 2 / 3 / 4.5 rem.

## Spacing & layout

- 8px base grid; section rhythm 80–120px desktop, 48–64px mobile.
- Content max-width 1200px; article measure 62ch; docs 72ch.
- Reader layout: article column centered; HUD as a slim bottom bar (desktop) / bottom sheet (mobile); calibration full-bleed.
- Responsive: 375px is the designed-for minimum, not an afterthought. Focus targets are ≥ 44px.

## Motion

- Slow, tidal easing: `cubic-bezier(0.22, 1, 0.36, 1)`, 300–600ms for structural moves; signal-driven motion is continuous (rAF) and never bounce.
- The breath ribbon follows the actual signal with 120ms smoothing; the dwell ring fills linearly.
- Reduced motion: no auto-scroll easing, no parallax, no pulsing; the focus ring becomes a solid outline and the ribbon becomes a numeric meter.

## Signature element

**The Tideline:** a full-width waterline at the bottom of the reader. It rises on inhale, falls on exhale, and its trailing "wet edge" doubles as reading progress. The focused link sits in the line's calm band. It is the one memorable thing; everything else stays quiet.

## Voice

Plain, specific, warm. "Your breath moves the page." Never "revolutionary AI-powered biometric solution." No exclamation marks. Sentence case.
