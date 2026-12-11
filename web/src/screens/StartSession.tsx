import { useRef, useState } from 'react'
import App from '../App'
import { go } from '../app/navigation'
import { useRecords } from '../app/RecordsContext'
import { usePatientRecord, type PatientRecord } from '../app/usePatientRecord'
import { LoadState } from '../components/records/LoadState'
import { jointById, type JointId } from '../features/movements/joints'
import { armOrder } from '../features/records/sessionPlan'
import type { ReadingInput } from '../features/records/types'
import { jointsOf, repeatVisit, type VisitChoice } from '../features/records/visits'
import { text } from '../text'
import { ChooseSession } from './ChooseSession'

const EMPTY: VisitChoice = { romType: 'AROM', movements: [], sides: 'both' }

type Unsaved = { joint: JointId; readings: ReadingInput[] }

/** Movements measured before this joint in the visit, so the bar over the camera can count across joints. */
const visitOffset = (plan: { movements: unknown[] }[], index: number) => plan.slice(0, index).reduce((n, g) => n + g.movements.length, 0)

/**
 * A visit: choose what to measure, then measure it one joint after another (the camera screen
 * takes one joint at a time). All joints are saved together at the end, one session per joint.
 */
function Flow({ record, repeat }: { record: PatientRecord; repeat: boolean }) {
  const { store, signOut } = useRecords()
  const { patient, sessions, measurements } = record
  const [initial] = useState<VisitChoice>(() => (repeat && repeatVisit(sessions, measurements)) || EMPTY)
  const [chosen, setChosen] = useState(initial)
  const [started, setStarted] = useState<VisitChoice | null>(null)
  const [index, setIndex] = useState(0)
  const done = useRef<ReadingInput[][]>([])
  const [unsaved, setUnsaved] = useState<Unsaved[] | null>(null)
  const [saving, setSaving] = useState(false)

  const save = async (items: Unsaved[], romType: VisitChoice['romType']) => {
    setUnsaved(items)
    setSaving(true)
    let rest = items
    let lastId: string | null = null
    try {
      while (rest.length > 0) {
        const { session } = await store.saveSession(patient.id, { romType, joint: rest[0].joint, notes: '' }, rest[0].readings)
        lastId = session.id
        rest = rest.slice(1)
        setUnsaved(rest)
      }
      if (lastId) go({ screen: 'session', patientId: patient.id, sessionId: lastId, justSaved: true })
    } catch {
      setUnsaved(rest)
      setSaving(false)
    }
  }

  const stop = () => {
    setStarted(null)
    setIndex(0)
    done.current = []
  }

  if (started && unsaved) {
    return (
      <main className="page narrow">
        {saving ? (
          <p className="muted" role="status">
            {text.measure.saving}
          </p>
        ) : (
          <div role="alert">
            <p className="error">{text.measure.saveFailed}</p>
            <button className="button primary" onClick={() => save(unsaved, started.romType)}>
              {text.measure.retry}
            </button>
          </div>
        )}
      </main>
    )
  }

  const plan = started ? jointsOf(started.movements) : []
  const current = plan[index]
  const joint = current && jointById(current.joint)
  if (started && current && joint) {
    return (
      <App
        key={`${index}-${joint.id}`}
        joint={joint}
        onHome={stop}
        plan={{
          movements: current.movements,
          arms: armOrder(started.sides, patient.affectedSide),
          title: text.sessionStart.measuringTitle(patient.name, text.romTypes[started.romType].name, joint.name, index + 1, plan.length),
          visit: { patientName: patient.name, fileNumber: patient.fileNumber, offset: visitOffset(plan, index), total: started.movements.length },
          onFinish: (readings) => {
            done.current[index] = readings
            if (index + 1 < plan.length) setIndex(index + 1)
            else void save(plan.map((g, i) => ({ joint: g.joint, readings: done.current[i] ?? [] })), started.romType)
          },
          onStop: stop,
        }}
      />
    )
  }
  return (
    <ChooseSession
      patient={patient}
      sessions={sessions}
      measurements={measurements}
      therapist={store.therapist.name}
      initial={chosen}
      onStart={(choice) => {
        setChosen(choice)
        done.current = []
        setIndex(0)
        setStarted(choice)
      }}
      onSignOut={signOut}
    />
  )
}

/** New visit for a patient: choose what to measure, measure it, save it. */
export function StartSession({ patientId, repeat }: { patientId: string; repeat: boolean }) {
  const loaded = usePatientRecord(patientId)
  return <LoadState loaded={loaded}>{(record) => <Flow record={record} repeat={repeat} />}</LoadState>
}
