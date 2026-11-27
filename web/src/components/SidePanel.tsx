import { useState } from 'react'
import type { Side } from '../features/elbow/elbowAngle'
import type { Check } from '../features/elbow/elbowChecks'
import { ELBOW_NORMAL } from '../features/elbow/elbowNorms'
import type { SessionState } from '../features/rom/RomSession'
import { armName, MOVEMENT_TEXT } from '../features/rom/prompts'
import { MoveGuide } from './MoveGuide'

const deg = (v: number | null) => (v === null ? '–' : `${Math.round(v)}°`)

const ARM_CHOICES: Record<string, Side[]> = {
  both: ['left', 'right'],
  left: ['left'],
  right: ['right'],
}

function Intro({ onBegin }: { onBegin: (arms: Side[]) => void }) {
  const [arms, setArms] = useState('both')
  return (
    <>
      <MoveGuide />
      <h2>Elbow range of motion</h2>
      <p>
        You'll straighten and bend each arm, holding each position for 3 seconds. A voice guides you through it.
      </p>
      <label className="field">
        Arms to measure
        <select value={arms} onChange={(e) => setArms(e.target.value)}>
          <option value="both">Both arms</option>
          <option value="left">Left arm only</option>
          <option value="right">Right arm only</option>
        </select>
      </label>
      <button className="primary" onClick={() => onBegin(ARM_CHOICES[arms])}>
        Start assessment
      </button>
    </>
  )
}

function CheckIcon({ ok }: { ok: boolean }) {
  return (
    <svg className={ok ? 'tick ok' : 'tick'} viewBox="0 0 20 20" aria-hidden="true">
      <circle cx="10" cy="10" r="9" />
      {ok && <path d="M 5.5 10.5 L 8.5 13.5 L 14.5 6.5" />}
    </svg>
  )
}

function Setup({ session, checks }: { session: SessionState; checks: Check[] }) {
  const allOk = checks.every((c) => c.ok)
  return (
    <>
      <p className="step-count">{session.arm && armName(session.arm)}</p>
      <h2>Get into position</h2>
      <ul className="checklist">
        {checks.map((c) => (
          <li key={c.id} className={c.ok ? 'ok' : ''}>
            <CheckIcon ok={c.ok} />
            {c.label}
          </li>
        ))}
      </ul>
      <div className="card-bar" aria-label={`Getting ready: ${Math.round(session.holdProgress * 100)}%`}>
        <div className="card-bar-fill" style={{ width: `${session.holdProgress * 100}%` }} />
        <span>{allOk ? 'Hold still…' : 'Waiting for a good position'}</span>
      </div>
    </>
  )
}

function Step({ session, onSkip }: { session: SessionState; onSkip: () => void }) {
  const step = session.steps[session.stepIndex]
  const text = MOVEMENT_TEXT[step.movement]
  const done = session.phase === 'celebrate'
  const fill = done ? 1 : session.holdProgress
  const holding = session.holdProgress > 0
  const secondsLeft = Math.ceil(3 * (1 - session.holdProgress))
  const status = done ? 'Done' : session.settling ? 'Get into the pose…' : holding ? `Holding… ${secondsLeft} s` : text.how
  return (
    <>
      <p className="step-count">
        Step {session.stepIndex + 1} of {session.steps.length}
        <span className="arm-chip">{armName(step.arm)}</span>
      </p>
      <div className="step-card">
        <div className="step-card-fill" style={{ width: `${fill * 100}%` }} />
        <h2>{text.title}</h2>
        <p>{status}</p>
      </div>
      <button className="quiet" onClick={onSkip}>
        Skip this step
      </button>
    </>
  )
}

function Results({ session, onRestart }: { session: SessionState; onRestart: () => void }) {
  const arms = [...new Set(session.steps.map((s) => s.arm))]
  return (
    <>
      <h2>Results</h2>
      <div className="results">
        {arms.map((arm) => {
          const r = session.results[arm]
          return (
            <section key={arm} className="result-arm">
              <MoveGuide
                range={r.extension !== null && r.flexion !== null ? { extension: r.extension, flexion: r.flexion } : undefined}
              />
              <h3>{armName(arm)}</h3>
              <table className="rom-result">
                <tbody>
                  <tr><th>Straightest</th><td>{deg(r.extension)}</td></tr>
                  <tr><th>Most bent</th><td>{deg(r.flexion)}</td></tr>
                  <tr>
                    <th>Range</th>
                    <td>{r.extension !== null && r.flexion !== null ? deg(r.flexion - r.extension) : '–'}</td>
                  </tr>
                </tbody>
              </table>
            </section>
          )
        })}
      </div>
      <p className="norm">
        Typical adult: {ELBOW_NORMAL.extension}–{ELBOW_NORMAL.flexion}° ({ELBOW_NORMAL.source}). A dash means the step was skipped.
      </p>
      <button className="primary" onClick={onRestart}>
        Measure again
      </button>
    </>
  )
}

interface Props {
  session: SessionState
  checks: Check[]
  onBegin: (arms: Side[]) => void
  onSkip: () => void
  onRestart: () => void
}

/** The right-hand panel: what to do now, for each part of the assessment. */
export function SidePanel({ session, checks, onBegin, onSkip, onRestart }: Props) {
  return (
    <aside className="panel">
      {session.phase === 'intro' && <Intro onBegin={onBegin} />}
      {session.phase === 'setup' && <Setup session={session} checks={checks} />}
      {(session.phase === 'step' || session.phase === 'celebrate' || session.phase === 'switch') &&
        session.steps[session.stepIndex] && <Step session={session} onSkip={onSkip} />}
      {session.phase === 'results' && <Results session={session} onRestart={onRestart} />}
    </aside>
  )
}
