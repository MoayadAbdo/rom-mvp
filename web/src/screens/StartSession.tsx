import { useState } from 'react'
import App from '../App'
import { go } from '../app/navigation'
import { useRecords } from '../app/RecordsContext'
import { usePatientRecord, type PatientRecord } from '../app/usePatientRecord'
import { LoadState } from '../components/records/LoadState'
import { jointById, type JointId } from '../features/movements/joints'
import { armOrder, repeatOf } from '../features/records/sessionPlan'
import type { ReadingInput } from '../features/records/types'
import { text } from '../text'
import { ChooseSession, type SessionChoice } from './ChooseSession'

type Started = SessionChoice & { joint: JointId }

function Flow({ record, repeat }: { record: PatientRecord; repeat: boolean }) {
  const { store } = useRecords()
  const { patient, sessions, measurements } = record
  const last = sessions[0]
  const [initial] = useState<SessionChoice>(() =>
    repeat && last ? repeatOf(last, measurements) : { romType: 'AROM', joint: null, movements: [], sides: 'both' },
  )
  const [started, setStarted] = useState<Started | null>(null)
  const [unsaved, setUnsaved] = useState<ReadingInput[] | null>(null)
  const [saving, setSaving] = useState(false)

  const save = async (readings: ReadingInput[], choice: Started) => {
    setUnsaved(readings)
    setSaving(true)
    try {
      const { session } = await store.saveSession(patient.id, { romType: choice.romType, joint: choice.joint, notes: '' }, readings)
      go({ screen: 'session', patientId: patient.id, sessionId: session.id, justSaved: true })
    } catch {
      setSaving(false)
    }
  }

  if (started && unsaved) {
    return (
      <main className="page narrow">
        {saving ? (
          <p className="muted">{text.measure.saving}</p>
        ) : (
          <>
            <p className="error">{text.measure.saveFailed}</p>
            <button className="button primary" onClick={() => save(unsaved, started)}>
              {text.measure.retry}
            </button>
          </>
        )}
      </main>
    )
  }

  const joint = started && jointById(started.joint)
  if (started && joint) {
    return (
      <App
        joint={joint}
        onHome={() => setStarted(null)}
        plan={{
          movements: started.movements,
          arms: armOrder(started.sides, patient.affectedSide),
          title: `${patient.name}, ${text.romTypes[started.romType].name}`,
          onFinish: (readings) => save(readings, started),
          onStop: () => setStarted(null),
        }}
      />
    )
  }
  return <ChooseSession patient={patient} initial={started ?? initial} onStart={setStarted} />
}

/** New session for a patient: choose what to measure, measure it, save it. */
export function StartSession({ patientId, repeat }: { patientId: string; repeat: boolean }) {
  const loaded = usePatientRecord(patientId)
  return <LoadState loaded={loaded}>{(record) => <Flow record={record} repeat={repeat} />}</LoadState>
}
