import type { Side } from '../../features/body/side'
import { ARM_CHOICES } from '../../features/measure/armsLine'
import { MOVEMENTS } from '../../features/movements/catalog'
import { fingerOf } from '../../features/movements/fingerMovements'
import type { MovementId, MovementSpec, WristSetup } from '../../features/movements/types'
import { isWrist } from '../../features/movements/wristMovements'
import type { PlanSteps } from '../../hooks/usePlanSteps'
import { text } from '../../text'
import { Guide3D } from '../Guide3D'
import { Segmented } from '../records/Segmented'
import { Select } from '../Select'

const P = text.panel

const wristOptions: { value: WristSetup; label: string }[] = [
  { value: 'upright', label: P.wristUpright },
  { value: 'table', label: P.wristTable },
]

const armOptions = (limb: 'arm' | 'hand'): { value: keyof typeof ARM_CHOICES; label: string }[] => [
  { value: 'both', label: P.bothArms(limb) },
  { value: 'left', label: P.leftOnly },
  { value: 'right', label: P.rightOnly },
]

interface Props {
  spec: MovementSpec
  movements: MovementId[]
  wristSetup: WristSetup
  /** A patient's session: movements and arms were chosen beforehand. */
  steps: PlanSteps | null
  onMovement: (id: MovementId) => void
  onWristSetup: (setup: WristSetup) => void
  onBegin: (arms: Side[]) => void
  /** Which arms to measure, without a patient (kept by the camera screen, which says what is measured now). */
  arms: keyof typeof ARM_CHOICES
  onArms: (arms: keyof typeof ARM_CHOICES) => void
  /** Why Start waits (the camera or the tracker is not ready yet), or null. */
  blocker: string | null
}

/** Before a movement: how to stand, and the choices left to make. */
export function Intro({ spec, movements, wristSetup, steps, onMovement, onWristSetup, onBegin, arms, onArms, blocker }: Props) {
  const stance = spec.stance ?? P.stance[spec.view]
  const limb = spec.view === 'fingers' ? 'hand' : 'arm'
  return (
    <>
      {/* Inside a visit the bar over the camera counts the steps across the whole visit. */}
      {steps && !steps.plan.visit && <p className="step-count">{text.measure.of(steps.index + 1, steps.total)}</p>}
      <Guide3D figure={spec.figure} finger={fingerOf(spec.id)} normalEnd={spec.normal?.end} side={arms === 'left' ? 'left' : 'right'} />
      <h2>{spec.name}</h2>
      <p>
        {stance}. {P.howItGoes(limb)}
      </p>
      {!steps && movements.length > 1 && (
        <Select
          className="field"
          label={P.whatToMeasure}
          options={movements.map((id) => ({ value: id, label: MOVEMENTS[id].name }))}
          value={spec.id}
          onChange={onMovement}
        />
      )}
      {isWrist(spec.id) && <Select className="field" label={P.wristSetup} options={wristOptions} value={wristSetup} onChange={onWristSetup} />}
      {!steps && (
        <div className="field">
          <span>{P.armsToMeasure(limb)}</span>
          <Segmented label={P.armsToMeasure(limb)} name="arms" options={armOptions(limb)} value={arms} onChange={onArms} />
        </div>
      )}
      <button className="button primary large" disabled={blocker !== null} aria-describedby={blocker ? 'start-wait' : undefined} onClick={() => onBegin(steps ? steps.plan.arms : ARM_CHOICES[arms])}>
        {P.begin}
      </button>
      {blocker && (
        <p className="start-wait" id="start-wait">
          {blocker}
        </p>
      )}
    </>
  )
}
