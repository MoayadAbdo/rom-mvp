import type { Side } from '../features/body/side'
import type { PlanSteps } from '../hooks/usePlanSteps'
import { text } from '../text'

interface Props {
  movementName: string
  side: Side
  steps: PlanSteps | null
  /** Back to the joints (no patient), or stop the patient's session. */
  onLeave: () => void
}

/** Above the camera: the way out, who is measured, and what. */
export function MeasureHeader({ movementName, side, steps, onLeave }: Props) {
  return (
    <header className="page-head">
      <button className="button small" onClick={onLeave}>
        {steps ? text.measure.stop : text.quick.allJoints}
      </button>
      <h1>
        {steps && <span className="head-who">{steps.plan.title}</span>}
        {movementName} <span className="side">{text.arm[side]}</span>
      </h1>
    </header>
  )
}
