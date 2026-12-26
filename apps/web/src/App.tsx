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
          // Both paths calibrate: the demo stream flows through the same
          // calibration as a camera, so the flow can be seen working - and a
          // real session measures the person's own breath and blinks.
          setStage('calibrate');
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
