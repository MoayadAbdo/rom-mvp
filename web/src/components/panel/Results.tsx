import type { CheckRecord } from '../../features/check/checkRecords'
import { MOVEMENTS } from '../../features/movements/catalog'
import { fingerOf } from '../../features/movements/fingerMovements'
import type { MovementSpec } from '../../features/movements/types'
import { suggestedFlag } from '../../features/records/limitation'
import type { SessionState } from '../../features/rom/RomSession'
import { limbName } from '../../features/rom/prompts'
import type { PlanSteps } from '../../hooks/usePlanSteps'
import { text } from '../../text'
import { ReferenceInputs } from '../check/ReferenceInputs'
import { Guide3D } from '../Guide3D'
import { Flag } from '../records/Flag'

const P = text.panel
const deg = (v: number | null) => (v === null ? '–' : `${Math.round(v)}°`)

export interface CheckOptions {
  model: string
  setup?: string
  onSave: (records: CheckRecord[]) => void
}

interface Props {
  session: SessionState
  spec: MovementSpec
  steps: PlanSteps | null
  onRestart: () => void
  /** Keep this movement's readings and go on (patient sessions only). */
  onKeep: () => void
  /** Check mode: goniometer readings under the results. */
  check?: CheckOptions
}

/** Readings for each arm, then measure again or (in a patient's session) go on. */
export function Results({ session, spec, steps, onRestart, onKeep, check }: Props) {
  const arms = [...new Set(session.steps.map((s) => s.arm))]
  return (
    <>
      {steps && !steps.plan.visit && <p className="step-count">{text.measure.of(steps.index + 1, steps.total)}</p>}
      <h2>{P.results}</h2>
      <p className="step-count">{spec.name}</p>
      <div className="results">
        {arms.map((arm) => {
          const { start, end } = session.results[arm]
          const range = start !== null && end !== null ? { start, end } : undefined
          return (
            <section key={arm} className="result-arm">
              <Guide3D figure={spec.figure} finger={fingerOf(spec.id)} normalEnd={spec.normal?.end} range={range} rest={!range} side={arm} />
              <h3>
                {limbName(arm, spec)} <Flag limited={suggestedFlag({ start, end }, spec.normal)} />
              </h3>
              <table className="rom-result">
                <tbody>
                  <tr>
                    <th>{spec.start.result}</th>
                    <td>{deg(start)}</td>
                  </tr>
                  <tr>
                    <th>{spec.end.result}</th>
                    <td>{deg(end)}</td>
                  </tr>
                  <tr>
                    <th>{P.range}</th>
                    <td>{range ? deg(range.end - range.start) : '–'}</td>
                  </tr>
                </tbody>
              </table>
            </section>
          )
        })}
      </div>
      {arms.some((arm) => session.rest[arm] !== null) && (
        <p className="norm">
          {P.restZero(
            arms
              .filter((arm) => session.rest[arm] !== null)
              .map((arm) => ` (${limbName(arm, spec).toLowerCase()}: read ${Math.round(session.rest[arm]!)}°)`)
              .join(''),
          )}
        </p>
      )}
      <p className="norm">
        {spec.normal ? P.typical(spec.normal.start, spec.normal.end, spec.normal.source) : P.noTypical} {P.dash}
      </p>
      {check && <ReferenceInputs session={session} spec={spec} setup={check.setup} model={check.model} onSave={check.onSave} />}
      {steps && (
        <button className="button primary large" onClick={onKeep}>
          {steps.next ? text.measure.next(MOVEMENTS[steps.next].name) : text.measure.finish}
        </button>
      )}
      <button className={steps ? 'button' : 'button primary large'} onClick={onRestart}>
        {text.measure.again}
      </button>
    </>
  )
}
