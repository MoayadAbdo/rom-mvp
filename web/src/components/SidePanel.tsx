import type { Side } from '../features/body/side'
import type { Check } from '../features/movements/movementChecks'
import type { MovementId, MovementSpec, WristSetup } from '../features/movements/types'
import type { SessionState } from '../features/rom/RomSession'
import type { PlanSteps } from '../hooks/usePlanSteps'
import { Intro } from './panel/Intro'
import { Results } from './panel/Results'
import { Setup } from './panel/Setup'
import { Step } from './panel/Step'

interface Props {
  session: SessionState
  spec: MovementSpec
  checks: Check[]
  movements: MovementId[]
  wristSetup: WristSetup
  steps: PlanSteps | null
  onMovement: (id: MovementId) => void
  onWristSetup: (setup: WristSetup) => void
  onBegin: (arms: Side[]) => void
  onSkip: () => void
  onRestart: () => void
  onKeep: () => void
}

/** The panel beside the camera: what to do now, for each part of the assessment. */
export function SidePanel({ session, spec, checks, movements, wristSetup, steps, onMovement, onWristSetup, onBegin, onSkip, onRestart, onKeep }: Props) {
  const inStep = session.phase === 'step' || session.phase === 'celebrate' || session.phase === 'switch'
  return (
    <aside className="panel">
      {session.phase === 'intro' && (
        <Intro spec={spec} movements={movements} wristSetup={wristSetup} steps={steps} onMovement={onMovement} onWristSetup={onWristSetup} onBegin={onBegin} />
      )}
      {session.phase === 'setup' && <Setup session={session} checks={checks} />}
      {inStep && session.steps[session.stepIndex] && <Step session={session} spec={spec} onSkip={onSkip} />}
      {session.phase === 'results' && <Results session={session} spec={spec} steps={steps} onRestart={onRestart} onKeep={onKeep} />}
    </aside>
  )
}
