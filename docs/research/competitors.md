# Adjacent products & competitors

Honest analysis of the field a Tideline user would compare us against. Claims are limited to well-known product capabilities; no invented metrics.

| Product | Problem framing | UX / how it works | Time to value | "Wow" moment | Gap Tideline attacks |
| --- | --- | --- | --- | --- | --- |
| **Tobii Dynavox** (eye-gaze AAC) | "Communicate & control a computer if you can't use your hands" | Dedicated eye tracker + calibrated gaze + dwell clicks on huge grids | Minutes of calibration; hardware setup; $$$$ | Move a cursor with your eyes | Expensive, needs gaze control, dwell clicking causes fatigue and accidental clicks; no breath channel |
| **OptiKey** (open source) | Free on-screen keyboard for eye trackers | Gaze + dwell over a keyboard, communicates via speech | Needs a separate eye tracker | Type with eyes | Same hardware dependency; no webcam-only path; blink/breath not fused |
| **Camera Mouse** | Mouse control with head movement | Webcam tracks head; dwell or switch to click | Quick install | Move the cursor by moving your head | Requires reliable neck/head control; no other signals; dated UX |
| **Apple Switch Control / AssistiveTouch** | Switch-based access to all of iOS | Auto-scanning over items; external or camera-based switches | Built in, but configuration is deep | One switch drives a whole phone | Binary, slow scanning; breath is at best a binary switch; steep setup |
| **Google Look to Speak** | "Say it with your eyes" | Gaze selects short phrases, gestures speak them | Seconds | Eyes become a voice | Narrow (speech phrases), phone-only, not general computer control |
| **Sip-and-puff** (Origin Instruments and others) | Breath as a switch for wheelchairs/devices | Tube + pressure sensor: sip = one action, puff = another | Needs hardware fitting | Breath moves a wheelchair | Requires a tube in the mouth, hardware, cleaning; binary levels only |
| **QuadStick** | Gaming with mouth | Mouth joystick + sip/puff + lip/breath switches | Hardware setup | Play console games hands-free | Hardware, cost, mouth fatigue; no camera; narrow gaming |
| **Breathwrk / Othership** | Wellbeing via breathwork | Guided audio/visual breathing sessions | Seconds | Calming visuals | They don't sense you; no adaptivity to your actual breath |
| **Voice Control / Dragon** | Hands-free computer use by voice | Dictation and commands | Quick | Speak and it types | Needs clear speech, noisy/shared spaces, privacy; fails for speech impairments |

## Synthesis

- Hands-free control today is split between **expensive eye/head hardware**, **binary switch scanning**, **tube-based breath hardware**, and **voice**.
- A webcam already exists on almost every laptop. Breath is the one continuous, quiet, analog signal available to many people who cannot use hands (including people with speech impairments).
- Nobody in this list fuses **continuous breath** (movement) with **blink** (commit) and **expression** (undo) into one calibrated, on-device interaction layer.
- The gap is not "another blink keyboard". It is **a breath-native interaction system** with real calibration, hysteresis, fatigue awareness, and a consent story.

**Positioning sentence:** *Tideline turns a laptop camera into a breath-driven reader for people who can't use their hands — breath scrolls, a blink selects, a smile goes back, and nothing leaves the machine.*
