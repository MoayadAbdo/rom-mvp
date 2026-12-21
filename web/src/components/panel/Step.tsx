import type { MovementSpec } from '../../features/movements/types'
import { canSkip, type SessionState } from '../../features/rom/RomSession'
import { limbName } from '../../features/rom/prompts'
import { text as strings } from '../../text'

const P = strings.panel

/** The pose to hold now; the card fills green while it's held. Skip shows only while the step runs (it does nothing during "Well done" or the arm switch). */
export function Step({ session, spec, onSkip }: { session: SessionState; spec: MovementSpec; onSkip: () => void }) {
  const step = session.steps[session.stepIndex]
  const text = spec[step.pose]
  const done = session.phase === 'celebrate'
  const fill = done ? 1 : session.holdProgress
  const holding = session.holdProgress > 0
  const secondsLeft = Math.ceil(3 * (1 - session.holdProgress))
  const status = done ? P.done : session.settling ? P.settle : holding ? P.holding(secondsLeft) : text.how
  return (
    <>
      <p className="step-count">
        {P.stepOf(session.stepIndex + 1, session.steps.length)}
        <span className="arm-chip">{limbName(step.arm, spec)}</span>
      </p>
      <div className="step-card">
        <div className="step-card-fill" style={{ transform: `scaleX(${fill})` }} />
        <h2>{text.title}</h2>
        <p>{status}</p>
      </div>
      {canSkip(session.phase) && (
        <button className="button" onClick={onSkip}>
          {P.skip}
        </button>
      )}
    </>
  )
}
