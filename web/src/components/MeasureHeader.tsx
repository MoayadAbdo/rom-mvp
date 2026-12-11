import { MOVEMENTS } from '../features/movements/catalog'
import { sidesWords } from '../features/measure/armsLine'
import type { PlanSteps } from '../hooks/usePlanSteps'
import { text } from '../text'

interface Props {
  movementName: string
  /** What is measured now, e.g. "Now: left arm, then right". */
  now: string
  steps: PlanSteps | null
  /** Back to the joints (no patient), or back to the patient's visit. */
  onLeave: () => void
}

/** Above the camera: whose visit and which step (or that nothing is saved), and what is measured now. */
export function MeasureHeader({ movementName, now, steps, onLeave }: Props) {
  const visit = steps?.plan.visit
  return (
    <>
      {steps && visit && (
        <div className="visit-bar" role="region" aria-label={text.measure.visit}>
          <p className="vb-who">
            <b>{visit.patientName}</b>
            {visit.fileNumber && <span>{text.measure.file(visit.fileNumber)}</span>}
            <span>{sidesWords(steps.plan.arms)}</span>
          </p>
          <p className="vb-step">{text.measure.stepOf(visit.offset + steps.index + 1, visit.total, MOVEMENTS[steps.movement].name)}</p>
          <button type="button" className="button small" onClick={onLeave}>
            {text.measure.backToVisit}
          </button>
        </div>
      )}
      <header className="page-head">
        {!steps && (
          <button type="button" className="button small" onClick={onLeave}>
            {text.quick.allJoints}
          </button>
        )}
        <h1>
          {movementName} <span className="side">{now}</span>
        </h1>
      </header>
      {!steps && <p className="no-patient-note">{text.measure.noPatient}</p>}
    </>
  )
}
