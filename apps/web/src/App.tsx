import { useState } from 'react';
import { defaultCalibration, type Calibration as CalibrationModel } from '@tideline/signal-engine';
import { useHashRoute, navigate } from './lib/router';
import type { SourceMode } from './lib/useSignalStream';
import { Landing } from './components/Landing';
import { DocsPage, PrivacyPage } from './components/Docs';
import { Consent } from './components/Consent';
import { Calibration } from './components/Calibration';
import { Reader } from './components/Reader';

type Stage = 'consent' | 'calibrate' | 'read';

function ReadFlow() {
  const [stage, setStage] = useState<Stage>('consent');
  const [mode, setMode] = useState<SourceMode>('demo');
  const [calibration, setCalibration] = useState<CalibrationModel>(defaultCalibration);

  if (stage === 'consent') {
    return (
      <Consent
        onBack={() => navigate('/')}
        onChoose={(chosen) => {
          setMode(chosen);
          // Demo signals are canned: there is nothing to calibrate, so go
          // straight to reading. Camera mode calibrates to the person.
          setStage(chosen === 'demo' ? 'read' : 'calibrate');
        }}
      />
    );
  }
  if (stage === 'calibrate') {
    return (
      <Calibration
        mode={mode}
        onBack={() => setStage('consent')}
        onUseDemo={() => setMode('demo')}
        onSkip={() => {
          setCalibration({ ...defaultCalibration });
          setStage('read');
        }}
        onDone={(model) => {
          setCalibration(model);
          setStage('read');
        }}
      />
    );
  }
  return (
    <Reader
      mode={mode}
      calibration={calibration}
      onEnd={() => setStage('consent')}
      onSwitchToDemo={() => setMode('demo')}
    />
  );
}

export function App() {
  const route = useHashRoute();
  if (route.startsWith('/read')) return <ReadFlow />;
  if (route === '/privacy') return <PrivacyPage />;
  if (route.startsWith('/docs')) {
    const slug = route.split('/')[2] ?? 'getting-started';
    return <DocsPage slug={slug} />;
  }
  return <Landing />;
}
