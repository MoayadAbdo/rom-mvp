import { useState } from 'react'
import type { Side } from '../features/body/side'
import { MOVEMENTS } from '../features/movements/catalog'
import type { Check } from '../features/movements/movementChecks'
import type { MovementId, MovementSpec, WristSetup } from '../features/movements/types'
import type { SessionState } from '../features/rom/RomSession'
import { fingerOf } from '../features/movements/fingerMovements'
import { isWrist } from '../features/movements/wristMovements'
import { limbName } from '../features/rom/prompts'
import { ReferenceInputs } from './check/ReferenceInputs'
import { Guide3D } from './Guide3D'
import type { CheckRecord } from '../features/check/checkRecords'

const deg = (v: number | null) => (v === null ? '–' : `${Math.round(v)}°`)

const ARM_CHOICES: Record<string, Side[]> = {
  both: ['left', 'right'],
  left: ['left'],
  right: ['right'],
}

interface IntroProps {
  spec: MovementSpec
  movements: MovementId[]
  wristSetup: WristSetup
  onMovement: (id: MovementId) => void
  onWristSetup: (setup: WristSetup) => void
  onBegin: (arms: Side[]) => void
}

// Distances for a laptop or phone camera; the distance check then says "Move closer" or "Move back".
// Camera at chest height: on CMU Panoptic, side raises read 1.4° off from there, 3.7° from higher up.
const STANCE = {
  side: 'Stand side-on to the camera, about 2 metres away, with the camera at chest height',
  front: 'Face the camera, about 2 metres away, with the camera at chest height',
  hand: 'Sit about an arm\'s length (60–90 cm) from the camera, with your forearm and hand in view',
  'end-on': 'Sit facing the camera, about an arm\'s length (60–90 cm) away, forearm pointing at it',
  fingers: 'Sit about 30–40 cm from the camera, with your hand close to it',
}

function Intro({ spec, movements, wristSetup, onMovement, onWristSetup, onBegin }: IntroProps) {
  const [arms, setArms] = useState('both')
  const stance = spec.stance ?? STANCE[spec.view]
  const limb = spec.view === 'fingers' ? 'hand' : 'arm'
  return (
    <>
      <Guide3D figure={spec.figure} finger={fingerOf(spec.id)} normalEnd={spec.normal?.end} side={arms === 'left' ? 'left' : 'right'} />
      <h2>{spec.name}</h2>
      <p>
        {stance}. For each {limb} you'll hold the starting position, then move as far as you can, holding each for 3
        seconds. A voice guides you through it.
      </p>
      {movements.length > 1 && (
        <label className="field">
          What to measure
          <select value={spec.id} onChange={(e) => onMovement(e.target.value as MovementId)}>
            {movements.map((id) => (
              <option key={id} value={id}>{MOVEMENTS[id].name}</option>
            ))}
          </select>
        </label>
      )}
      {isWrist(spec.id) && (
        <label className="field">
          Wrist setup
          <select value={wristSetup} onChange={(e) => onWristSetup(e.target.value as WristSetup)}>
            <option value="upright">Upright, camera in front</option>
            <option value="table">On the table (textbook)</option>
          </select>
        </label>
      )}
      <label className="field">
        {limb === 'hand' ? 'Hands' : 'Arms'} to measure
        <select value={arms} onChange={(e) => setArms(e.target.value)}>
          <option value="both">Both {limb}s</option>
          <option value="left">Left {limb} only</option>
          <option value="right">Right {limb} only</option>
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

function Setup({ session, spec, checks }: { session: SessionState; spec: MovementSpec; checks: Check[] }) {
  const allOk = checks.length > 0 && checks.every((c) => c.ok)
  return (
    <>
      <p className="step-count">{session.arm && limbName(session.arm, spec)}</p>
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

function Step({ session, spec, onSkip }: { session: SessionState; spec: MovementSpec; onSkip: () => void }) {
  const step = session.steps[session.stepIndex]
  const text = spec[step.pose]
  const done = session.phase === 'celebrate'
  const fill = done ? 1 : session.holdProgress
  const holding = session.holdProgress > 0
  const secondsLeft = Math.ceil(3 * (1 - session.holdProgress))
  const status = done ? 'Done' : session.settling ? 'Get into the pose…' : holding ? `Holding… ${secondsLeft} s` : text.how
  return (
    <>
      <p className="step-count">
        Step {session.stepIndex + 1} of {session.steps.length}
        <span className="arm-chip">{limbName(step.arm, spec)}</span>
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

export interface CheckOptions {
  model: string
  setup?: string
  onSave: (records: CheckRecord[]) => void
}

function Results({ session, spec, onRestart, check }: { session: SessionState; spec: MovementSpec; onRestart: () => void; check?: CheckOptions }) {
  const arms = [...new Set(session.steps.map((s) => s.arm))]
  return (
    <>
      <h2>Results</h2>
      <p className="step-count">{spec.name}</p>
      <div className="results">
        {arms.map((arm) => {
          const { start, end } = session.results[arm]
          const range = start !== null && end !== null ? { start, end } : undefined
          return (
            <section key={arm} className="result-arm">
              <Guide3D figure={spec.figure} finger={fingerOf(spec.id)} normalEnd={spec.normal?.end} range={range} rest={!range} side={arm} />
              <h3>{limbName(arm, spec)}</h3>
              <table className="rom-result">
                <tbody>
                  <tr><th>{spec.start.result}</th><td>{deg(start)}</td></tr>
                  <tr><th>{spec.end.result}</th><td>{deg(end)}</td></tr>
                  <tr><th>Range</th><td>{range ? deg(range.end - range.start) : '–'}</td></tr>
                </tbody>
              </table>
            </section>
          )
        })}
      </div>
      {arms.some((arm) => session.rest[arm] !== null) && (
        <p className="norm">
          Arm down at your side is taken as 0°
          {arms
            .filter((arm) => session.rest[arm] !== null)
            .map((arm) => ` (${limbName(arm, spec).toLowerCase()}: read ${Math.round(session.rest[arm]!)}°)`)
            .join('')}
          .
        </p>
      )}
      <p className="norm">
        {spec.normal
          ? `Typical adult: ${spec.normal.start}–${spec.normal.end}° (${spec.normal.source}).`
          : 'No typical adult value is listed for this movement.'}{' '}
        A dash means the step was skipped.
      </p>
      {check && <ReferenceInputs session={session} spec={spec} setup={check.setup} model={check.model} onSave={check.onSave} />}
      <button className="primary" onClick={onRestart}>
        Measure again
      </button>
    </>
  )
}

interface Props {
  session: SessionState
  spec: MovementSpec
  checks: Check[]
  movements: MovementId[]
  wristSetup: WristSetup
  onMovement: (id: MovementId) => void
  onWristSetup: (setup: WristSetup) => void
  onBegin: (arms: Side[]) => void
  onSkip: () => void
  onRestart: () => void
  /** Check mode: reference readings under the results. */
  check?: CheckOptions
}

/** The right-hand panel: what to do now, for each part of the assessment. */
export function SidePanel({ session, spec, checks, movements, wristSetup, onMovement, onWristSetup, onBegin, onSkip, onRestart, check }: Props) {
  const inStep = session.phase === 'step' || session.phase === 'celebrate' || session.phase === 'switch'
  return (
    <aside className="panel">
      {session.phase === 'intro' && <Intro spec={spec} movements={movements} wristSetup={wristSetup} onMovement={onMovement} onWristSetup={onWristSetup} onBegin={onBegin} />}
      {session.phase === 'setup' && <Setup session={session} spec={spec} checks={checks} />}
      {inStep && session.steps[session.stepIndex] && <Step session={session} spec={spec} onSkip={onSkip} />}
      {session.phase === 'results' && <Results session={session} spec={spec} onRestart={onRestart} check={check} />}
    </aside>
  )
}
