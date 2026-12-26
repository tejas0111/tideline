# Project scorecard

This self-assessment summarizes the design review. The [judging guide](judging-guide.md) links each criterion to implementation evidence.

| Criterion | Evidence | Remaining question |
| --- | --- | --- |
| Use of SmartSpectra | [SDK adapter](../apps/bridge/src/sources/smartspectra.ts), [signal evaluation](eval.md) | How do the gesture rules perform with live camera noise? |
| Usability | Switch scanning, adjustable dwell, keyboard controls and [accessibility checks](../apps/web/e2e/a11y.spec.ts) | Can readers with limited hand mobility use the desk comfortably over long sessions? |
| Originality | [Line-locked scrolling](adr/0003-line-locked-scrolling.md) combines continuous breath control with deliberate blink selection. | How does this compare with switch scanning for sustained reading? |

## Review findings

The review identified accidental activation and setup without a mouse as priorities. The focus ring now arms after a steady dwell. Smile and double-blink undo are off by default. Consent supports a single switch, and breath scanning reaches settings and dialogs.

The [demo](demo/tideline-demo.mp4) and [short cut](demo/tideline-social-60s.mp4) show synthetic signals. Neither demonstrates live sensor accuracy or replaces testing with readers.
