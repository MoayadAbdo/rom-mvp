// Visual review page: the side panel and video overlays in each phase, with fixed values.
import { createRoot } from 'react-dom/client'
import { DemoInset } from '../src/components/DemoInset'
import { SidePanel } from '../src/components/SidePanel'
import { QualityBanner, StepOverlay } from '../src/components/StageOverlays'
import type { Check } from '../src/features/elbow/elbowChecks'
import type { SessionState, StepDef } from '../src/features/rom/RomSession'
import '../src/index.css'

const steps: StepDef[] = [
  { arm: 'left', movement: 'straighten' },
  { arm: 'left', movement: 'bend' },
  { arm: 'right', movement: 'straighten' },
  { arm: 'right', movement: 'bend' },
]
const base: SessionState = {
  phase: 'intro', steps, stepIndex: 0, arm: 'left', holdProgress: 0, settling: false, lastReading: null,
  results: { left: { extension: null, flexion: null }, right: { extension: null, flexion: null } },
}
const checks: Check[] = [
  { id: 'person', label: 'Person in view', ok: true, fix: '' },
  { id: 'arm', label: 'Whole arm and hip in view', ok: true, fix: '' },
  { id: 'distance', label: 'Right distance', ok: false, fix: 'Move closer' },
  { id: 'side', label: 'Standing side-on', ok: true, fix: '' },
  { id: 'near', label: 'Left arm toward the camera', ok: false, fix: '' },
]
const states: SessionState[] = [
  base,
  { ...base, phase: 'setup', holdProgress: 0 },
  { ...base, phase: 'step', stepIndex: 1, holdProgress: 0.55 },
  { ...base, phase: 'celebrate', stepIndex: 1, lastReading: 138 },
  { ...base, phase: 'switch', stepIndex: 2, arm: 'right' },
  { ...base, phase: 'results', results: { left: { extension: 3, flexion: 138 }, right: { extension: 6, flexion: null } } },
]
const noop = () => {}

createRoot(document.getElementById('root')!).render(
  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 380px)', gap: 28, padding: 16 }}>
    {states.map((s) => (
      <div key={s.phase}>
        <div className="camera" style={{ height: 210, marginBottom: 12, background: '#3b4b58' }}>
          {(s.phase === 'setup' || s.phase === 'step') && <QualityBanner message="Move closer" />}
          {s.phase === 'step' && <DemoInset movement="bend" stepKey="1" />}
          <StepOverlay session={s} />
        </div>
        <SidePanel session={s} checks={checks} onBegin={noop} onSkip={noop} onRestart={noop} />
      </div>
    ))}
  </div>,
)
