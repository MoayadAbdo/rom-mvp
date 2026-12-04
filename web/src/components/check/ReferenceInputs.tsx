import { useState } from 'react'
import type { Side } from '../../features/body/side'
import type { CheckRecord } from '../../features/check/checkRecords'
import type { MovementSpec, Pose } from '../../features/movements/types'
import type { SessionState } from '../../features/rom/RomSession'
import { armName } from '../../features/rom/prompts'

interface Props {
  session: SessionState
  spec: MovementSpec
  setup?: string
  model: string
  onSave: (records: CheckRecord[]) => void
}

const PERSON_KEY = 'rom-check-person'
const POSES: Pose[] = ['start', 'end']
const parse = (v: string) => (v.trim() === '' ? null : Number(v))

/** Check mode: type the goniometer reading next to each app reading, then save the pairs. */
export function ReferenceInputs({ session, spec, setup, model, onSave }: Props) {
  const arms = [...new Set(session.steps.map((s) => s.arm))]
  const [person, setPerson] = useState(() => sessionStorage.getItem(PERSON_KEY) ?? '')
  const [values, setValues] = useState<Record<string, string>>({})
  const [saved, setSaved] = useState(0)
  const key = (arm: Side, pose: Pose) => `${arm}-${pose}`
  const filled = arms.flatMap((arm) =>
    POSES.flatMap((pose) => {
      const app = session.results[arm][pose]
      const reference = parse(values[key(arm, pose)] ?? '')
      return app !== null && reference !== null && Number.isFinite(reference) ? [{ arm, pose, app, reference }] : []
    }),
  )
  const save = () => {
    sessionStorage.setItem(PERSON_KEY, person)
    const time = new Date().toISOString()
    onSave(
      filled.map(({ arm, pose, app, reference }) => ({
        id: `${time}-${arm}-${pose}`,
        time,
        person: person.trim() || 'unnamed',
        movement: spec.id,
        movementName: spec.name,
        setup,
        arm,
        pose,
        model,
        app,
        reference,
      })),
    )
    setSaved(filled.length)
    setValues({})
  }

  return (
    <form
      className="reference"
      onSubmit={(e) => {
        e.preventDefault()
        if (filled.length) save()
      }}
    >
      <h3>Reference readings</h3>
      <p className="hint">Measure the same held position with the goniometer and type what it reads.</p>
      <label className="field">
        Person (initials or a code)
        <input value={person} onChange={(e) => setPerson(e.target.value)} maxLength={20} autoComplete="off" />
      </label>
      <table className="reference-table">
        <thead>
          <tr><th></th><th>App</th><th>Goniometer</th></tr>
        </thead>
        <tbody>
          {arms.flatMap((arm) =>
            POSES.map((pose) => {
              const app = session.results[arm][pose]
              if (app === null) return null
              return (
                <tr key={key(arm, pose)}>
                  <th>{armName(arm)}, {spec[pose].result.toLowerCase()}</th>
                  <td>{Math.round(app)}°</td>
                  <td>
                    <input
                      type="number"
                      inputMode="decimal"
                      step="any"
                      min={-90}
                      max={180}
                      aria-label={`Goniometer reading, ${armName(arm)}, ${spec[pose].result}`}
                      value={values[key(arm, pose)] ?? ''}
                      onChange={(e) => setValues((v) => ({ ...v, [key(arm, pose)]: e.target.value }))}
                    />
                  </td>
                </tr>
              )
            }),
          )}
        </tbody>
      </table>
      <button className="quiet" type="submit" disabled={!filled.length}>
        Save {filled.length || ''} reading{filled.length === 1 ? '' : 's'}
      </button>
      {saved > 0 && <p className="hint">Saved {saved}. See "Accuracy so far" at the top.</p>}
    </form>
  )
}
