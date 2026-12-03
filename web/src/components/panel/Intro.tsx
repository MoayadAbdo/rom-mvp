import { useState } from 'react'
import type { Side } from '../../features/body/side'
import { MOVEMENTS } from '../../features/movements/catalog'
import type { MovementId, MovementSpec, WristSetup } from '../../features/movements/types'
import type { PlanSteps } from '../../hooks/usePlanSteps'
import { text } from '../../text'
import { MoveGuide } from '../MoveGuide'

const ARM_CHOICES: Record<string, Side[]> = {
  both: ['left', 'right'],
  left: ['left'],
  right: ['right'],
}

const P = text.panel

interface Props {
  spec: MovementSpec
  movements: MovementId[]
  wristSetup: WristSetup
  /** A patient's session: movements and arms were chosen beforehand. */
  steps: PlanSteps | null
  onMovement: (id: MovementId) => void
  onWristSetup: (setup: WristSetup) => void
  onBegin: (arms: Side[]) => void
}

/** Before a movement: how to stand, and the choices left to make. */
export function Intro({ spec, movements, wristSetup, steps, onMovement, onWristSetup, onBegin }: Props) {
  const [arms, setArms] = useState('both')
  const stance = spec.stance ?? P.stance[spec.view]
  return (
    <>
      {steps && <p className="step-count">{text.measure.of(steps.index + 1, steps.total)}</p>}
      <MoveGuide figure={spec.figure} normalEnd={spec.normal?.end} />
      <h2>{spec.name}</h2>
      <p>
        {stance}. {P.howItGoes}
      </p>
      {!steps && movements.length > 1 && (
        <label className="field">
          {P.whatToMeasure}
          <select value={spec.id} onChange={(e) => onMovement(e.target.value as MovementId)}>
            {movements.map((id) => (
              <option key={id} value={id}>
                {MOVEMENTS[id].name}
              </option>
            ))}
          </select>
        </label>
      )}
      {spec.usesHand && (
        <label className="field">
          {P.wristSetup}
          <select value={wristSetup} onChange={(e) => onWristSetup(e.target.value as WristSetup)}>
            <option value="upright">{P.wristUpright}</option>
            <option value="table">{P.wristTable}</option>
          </select>
        </label>
      )}
      {!steps && (
        <label className="field">
          {P.armsToMeasure}
          <select value={arms} onChange={(e) => setArms(e.target.value)}>
            <option value="both">{P.bothArms}</option>
            <option value="left">{P.leftArmOnly}</option>
            <option value="right">{P.rightArmOnly}</option>
          </select>
        </label>
      )}
      <button className="button primary large" onClick={() => onBegin(steps ? steps.plan.arms : ARM_CHOICES[arms])}>
        {P.begin}
      </button>
    </>
  )
}
