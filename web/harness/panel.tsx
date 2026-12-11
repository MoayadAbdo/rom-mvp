// Visual review page: the side panel and video overlays in each phase, for one movement.
// ?movement=shoulder-abduction picks which.
import { createRoot } from 'react-dom/client'
import { DemoInset } from '../src/components/DemoInset'
import { SidePanel } from '../src/components/SidePanel'
import { QualityBanner, StepOverlay } from '../src/components/StageOverlays'
import { MOVEMENTS, MOVEMENT_ORDER, initialMovement } from '../src/features/movements/catalog'
import type { Check } from '../src/features/movements/movementChecks'
import type { SessionState, StepDef } from '../src/features/rom/RomSession'
import '../src/index.css'

const spec = MOVEMENTS[initialMovement(location.search, MOVEMENT_ORDER)]
const steps: StepDef[] = [
  { arm: 'left', pose: 'start' },
  { arm: 'left', pose: 'end' },
  { arm: 'right', pose: 'start' },
  { arm: 'right', pose: 'end' },
]
const base: SessionState = {
  phase: 'intro', steps, stepIndex: 0, arm: 'left', holdProgress: 0, settling: false, lastReading: null,
  results: { left: { start: null, end: null }, right: { start: null, end: null } },
  rest: { left: null, right: null },
}
const checks: Check[] = [
  { id: 'person', label: 'Person in view', ok: true, fix: '' },
  { id: 'inView', label: 'Whole arm and hip in view', ok: true, fix: '' },
  { id: 'distance', label: 'Right distance', ok: false, fix: 'Move closer' },
  { id: 'view', label: spec.view === 'side' ? 'Standing side-on' : 'Facing the camera', ok: true, fix: '' },
  { id: 'headroom', label: 'Room above your head', ok: false, fix: '' },
]
const top = (spec.normal?.end ?? 30) - 15
const states: SessionState[] = [
  base,
  { ...base, phase: 'setup' },
  { ...base, phase: 'step', stepIndex: 1, holdProgress: 0.55 },
  { ...base, phase: 'celebrate', stepIndex: 1, lastReading: top },
  { ...base, phase: 'switch', stepIndex: 2, arm: 'right' },
  { ...base, phase: 'results', results: { left: { start: 4, end: top }, right: { start: 6, end: null } } },
]
const noop = () => {}

createRoot(document.getElementById('root')!).render(
  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 380px)', gap: 28, padding: 16 }}>
    {states.map((s) => (
      <div key={s.phase}>
        <div className="camera" style={{ height: 210, marginBottom: 12, background: '#3b4b58' }}>
          {(s.phase === 'setup' || s.phase === 'step') && <QualityBanner message="Move closer" />}
          {s.phase === 'step' && <DemoInset figure={spec.figure} pose="end" normalEnd={spec.normal?.end} stepKey="1" />}
          <StepOverlay session={s} spec={spec} />
        </div>
        <SidePanel
          session={s}
          spec={spec}
          checks={checks}
          movements={[spec.id]}
          wristSetup="upright"
          steps={null}
          onMovement={noop}
          onWristSetup={noop}
          onBegin={noop}
          arms="both"
          onArms={noop}
          blocker={null}
          onSkip={noop}
          onRestart={noop}
          onKeep={noop}
        />
      </div>
    ))}
  </div>,
)
