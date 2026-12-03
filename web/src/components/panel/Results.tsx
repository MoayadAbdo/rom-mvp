import { MOVEMENTS } from '../../features/movements/catalog'
import type { MovementSpec } from '../../features/movements/types'
import { suggestedFlag } from '../../features/records/limitation'
import type { SessionState } from '../../features/rom/RomSession'
import { armName } from '../../features/rom/prompts'
import type { PlanSteps } from '../../hooks/usePlanSteps'
import { text } from '../../text'
import { MoveGuide } from '../MoveGuide'
import { Flag } from '../records/Flag'

const P = text.panel
const deg = (v: number | null) => (v === null ? '–' : `${Math.round(v)}°`)

interface Props {
  session: SessionState
  spec: MovementSpec
  steps: PlanSteps | null
  onRestart: () => void
  /** Keep this movement's readings and go on (patient sessions only). */
  onKeep: () => void
}

/** Readings for each arm, then measure again or (in a patient's session) go on. */
export function Results({ session, spec, steps, onRestart, onKeep }: Props) {
  const arms = [...new Set(session.steps.map((s) => s.arm))]
  return (
    <>
      {steps && <p className="step-count">{text.measure.of(steps.index + 1, steps.total)}</p>}
      <h2>{P.results}</h2>
      <p className="step-count">{spec.name}</p>
      <div className="results">
        {arms.map((arm) => {
          const { start, end } = session.results[arm]
          const range = start !== null && end !== null ? { start, end } : undefined
          return (
            <section key={arm} className="result-arm">
              <MoveGuide figure={spec.figure} normalEnd={spec.normal?.end} range={range} />
              <h3>
                {armName(arm)} <Flag limited={suggestedFlag({ start, end }, spec.normal)} />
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
      <p className="norm">
        {spec.normal ? P.typical(spec.normal.start, spec.normal.end, spec.normal.source) : P.noTypical} {P.dash}
      </p>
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
