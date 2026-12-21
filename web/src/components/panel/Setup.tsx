import type { Check } from '../../features/movements/movementChecks'
import type { MovementSpec } from '../../features/movements/types'
import type { SessionState } from '../../features/rom/RomSession'
import { limbName } from '../../features/rom/prompts'
import { text } from '../../text'

const P = text.panel

function CheckIcon({ ok }: { ok: boolean }) {
  return (
    <svg className={ok ? 'tick ok' : 'tick'} viewBox="0 0 20 20" aria-hidden="true">
      <circle cx="10" cy="10" r="9" />
      {ok && <path d="M 5.5 10.5 L 8.5 13.5 L 14.5 6.5" />}
    </svg>
  )
}

/** Position checklist; fills while the good position is held. Skip moves on when a check can't pass. */
export function Setup({ session, spec, checks, onSkip }: { session: SessionState; spec: MovementSpec; checks: Check[]; onSkip: () => void }) {
  const allOk = checks.length > 0 && checks.every((c) => c.ok)
  return (
    <>
      <p className="step-count">{session.arm && limbName(session.arm, spec)}</p>
      <h2>{P.getInPosition}</h2>
      <ul className="checklist">
        {checks.map((c) => (
          <li key={c.id} className={c.ok ? 'ok' : ''}>
            <CheckIcon ok={c.ok} />
            {c.label}
          </li>
        ))}
      </ul>
      <div className="card-bar" aria-label={P.gettingReady(Math.round(session.holdProgress * 100))}>
        <div className="card-bar-fill" style={{ width: `${session.holdProgress * 100}%` }} />
        <span>{allOk ? P.holdStill : P.waiting}</span>
      </div>
      <button className="button" onClick={onSkip}>
        {P.skip}
      </button>
    </>
  )
}
