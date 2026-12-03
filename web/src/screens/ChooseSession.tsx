import { useState } from 'react'
import { JointPicker } from '../components/JointPicker'
import { MOVEMENTS } from '../features/movements/catalog'
import { jointById, offered, type JointId } from '../features/movements/joints'
import type { MovementId } from '../features/movements/types'
import { armOrder, type SidesChoice } from '../features/records/sessionPlan'
import { ROM_TYPES, type Patient, type RomType } from '../features/records/types'
import { text } from '../text'

const T = text.sessionStart

export interface SessionChoice {
  romType: RomType
  joint: JointId | null
  movements: MovementId[]
  sides: SidesChoice
}

interface Props {
  patient: Patient
  initial: SessionChoice
  onStart: (choice: SessionChoice & { joint: JointId }) => void
}

/** Before measuring: type of movement, joint, movements and sides. The camera is still off. */
export function ChooseSession({ patient, initial, onStart }: Props) {
  const [choice, setChoice] = useState(initial)
  const set = (change: Partial<SessionChoice>) => setChoice((c) => ({ ...c, ...change }))
  const joint = jointById(choice.joint)
  const available = joint ? offered(joint, location.search) : []
  const picked = choice.movements.filter((m) => available.includes(m))
  const order = armOrder('both', patient.affectedSide)
  const toggle = (m: MovementId, on: boolean) =>
    set({ movements: on ? available.filter((a) => a === m || picked.includes(a)) : picked.filter((p) => p !== m) })

  return (
    <main className="page narrow-wide">
      <a className="back-link" href={`#/patients/${encodeURIComponent(patient.id)}`}>
        {patient.name}
      </a>
      <h1 className="title">{T.title}</h1>

      <fieldset className="field">
        <legend className="field-label">{T.romType}</legend>
        <div className="choice-row">
          {ROM_TYPES.map((t) => (
            <label key={t} className="choice">
              <input type="radio" name="rom-type" checked={choice.romType === t} onChange={() => set({ romType: t })} />
              <span className="choice-name">
                {text.romTypes[t].name} <span className="muted">{text.romTypes[t].long}</span>
              </span>
              <span className="choice-help">{text.romTypes[t].help}</span>
            </label>
          ))}
        </div>
        {choice.romType !== 'AROM' && <p className="field-help">{T.handsNote}</p>}
      </fieldset>

      <fieldset className="field">
        <legend className="field-label">{T.joint}</legend>
        <JointPicker
          selected={choice.joint ?? undefined}
          soonLabel={T.soon}
          onPick={(j) => set({ joint: j.id, movements: offered(j, location.search) })}
        />
      </fieldset>

      {joint && (
        <fieldset className="field">
          <legend className="field-label">{T.movements}</legend>
          <div className="check-list">
            {available.map((m) => (
              <label key={m} className="check">
                <input type="checkbox" checked={picked.includes(m)} onChange={(e) => toggle(m, e.target.checked)} />
                {MOVEMENTS[m].name}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <fieldset className="field">
        <legend className="field-label">{T.sides}</legend>
        <div className="segmented">
          {(['both', 'left', 'right'] as SidesChoice[]).map((s) => (
            <label key={s}>
              <input type="radio" name="sides" checked={choice.sides === s} onChange={() => set({ sides: s })} />
              <span>{s === 'both' ? T.both : s === 'left' ? T.leftOnly : T.rightOnly}</span>
            </label>
          ))}
        </div>
        {choice.sides === 'both' && (patient.affectedSide === 'left' || patient.affectedSide === 'right') && (
          <p className="field-help">{T.bothOrder(text.sides[order[0]])}</p>
        )}
      </fieldset>

      <div className="actions">
        <button
          className="button primary large"
          disabled={!joint || picked.length === 0}
          onClick={() => joint && onStart({ ...choice, joint: joint.id, movements: picked })}
        >
          {T.begin}
        </button>
        <span className="muted">{joint && picked.length === 0 ? T.pickMovement : T.cameraNote}</span>
      </div>
    </main>
  )
}
