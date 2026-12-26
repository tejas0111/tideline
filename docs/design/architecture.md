# Tideline — architecture

## System overview

```mermaid
flowchart LR
    subgraph Device["Local signal processing"]
        Cam["Camera / video file"] --> SDK["SmartSpectra SDK<br/>breathing · blink · expression · pulse"]
        SDK --> Bridge["apps/bridge<br/>Node WS service"]
        Bridge -->|"SignalFrame JSON"| Web["apps/web<br/>React reader"]
        Web --> Engine["packages/signal-engine<br/>calibration · gestures · focus"]
        Engine --> UI["Reader UI<br/>scroll · focus ring · actions"]
        UI --> Store["localStorage<br/>settings only"]
    end
    Demo["Bundled replay session<br/>(labeled demo data)"] --> Web
    Docs["docs/ · markdown"] --> Web
```

## Core-flow sequence

```mermaid
sequenceDiagram
    actor Reader
    participant Web as Reader UI
    participant Engine as Signal Engine
    participant Bridge as Bridge (SDK)
    participant SDK as SmartSpectra

    Reader->>Web: Choose camera and grant permission
    Web->>Bridge: WS connect /signals
    Bridge->>SDK: SmartSpectraSDK({ metrics, enableTelemetry:false })
    SDK-->>Bridge: metrics(buf, ts) + validation + blink/expression
    Bridge-->>Web: SignalFrame { t, breath, face, cardio, quality }
    Web->>Engine: push(frame)
    Engine-->>Web: scroll(v) / focusable(index) / blink(single) / smile / pause
    Reader->>Web: exhale → page glides
    Reader->>Web: blink → open focused link
    Reader->>Web: smile → back (if enabled)
    Web-->>Reader: update the reading surface
```

## Data model

```mermaid
classDiagram
    class SignalFrame {
      number t
      Breath breath
      Face face
      Cardio cardio
      Quality quality
    }
    class Breath {
      number chest
      number abdomen
      number rate
      number confidence
    }
    class Face {
      boolean present
      boolean blink
      boolean talking
      string expression
      number confidence
    }
    class Cardio {
      number pulse
      number hrvRmssd
      boolean hrvStable
    }
    class Quality {
      string level
      string hint
    }
    class GestureState {
      number scrollVelocity
      string direction
      number focusIndex
      string lastAction
      boolean paused
    }
    SignalFrame --> Breath
    SignalFrame --> Face
    SignalFrame --> Cardio
    SignalFrame --> Quality
    SignalFrame --> GestureState : processed by engine
```

## Packages

| Path | Responsibility | Depends on |
| --- | --- | --- |
| `packages/signal-engine` | Pure TS: normalization, calibration model, breath→velocity, blink classifier, smile latch, focus ladder, pause gating. Fully unit-tested. | nothing |
| `apps/bridge` | SmartSpectra adapter, metric decoding → `SignalFrame`, WS server, replay source. | SDK (optional peer), `ws`, `express` |
| `apps/web` | Landing, consent, calibration, reader, docs, privacy; WS client + in-browser replay. | React, `signal-engine` |
| `packages/protocol` | Shared `SignalFrame` / message types and RGBA frame codec. | nothing |

## Key decisions

- **Breath = continuous, face = discrete.** The only signal with bandwidth for motion is breathing; blinks and smiles commit. This mirrors switch-scanning mental models.
- **Engine is pure and framework-free** so every gesture rule is testable without a camera.
- **Confidence gating over guessing.** Stale or unvalidated signals produce *no action*, not a best guess.
- **Replay is a first-class source**, not a fake: the same `SignalFrame` contract feeds the same engine. Bundled demo data is labeled.
- **Telemetry off.** Signal recording requires an explicit developer opt-in.

## Failure modes

| Failure | Behavior |
| --- | --- |
| No face / look away | Pause scrolling, dim HUD, show "I can't see you" |
| Poor lighting / motion | Keep last safe state, show validation hint, do not click |
| SDK missing or no camera | Offer demo signals; bridge explains the exact missing piece |
| WebSocket drops | Stop browser capture and retry the connection |
| User fatigues | Break nudge after 20 minutes; always-visible Pause |
