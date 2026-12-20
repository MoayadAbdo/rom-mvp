import { useRef, useState } from 'react'
import App from '../App'
import { go } from '../app/navigation'
import { useRecords } from '../app/RecordsContext'
import { usePatientRecord, type PatientRecord } from '../app/usePatientRecord'
import { LoadState } from '../components/records/LoadState'
import { jointById } from '../features/movements/joints'
import { dayOf } from '../features/records/patientSheet'
import { armOrder } from '../features/records/sessionPlan'
import { VisitSaver } from '../features/records/VisitSaver'
import { jointsOf, repeatVisit, visitToContinue, type VisitChoice } from '../features/records/visits'
import { text } from '../text'
import { ChooseSession } from './ChooseSession'

const EMPTY: VisitChoice = { romType: 'AROM', movements: [], sides: 'both' }

/** Movements measured before this joint in the visit, so the bar over the camera can count across joints. */
const visitOffset = (plan: { movements: unknown[] }[], index: number) => plan.slice(0, index).reduce((n, g) => n + g.movements.length, 0)

/**
 * A visit: choose what to measure, then measure it one joint after another (the camera screen
 * takes one joint at a time). Each joint is saved as its own session as soon as it is done; a visit
 * left early stays "Not finished", and starting again the same day carries it on.
 */
function Flow({ record, repeat }: { record: PatientRecord; repeat: boolean }) {
  const { store, signOut } = useRecords()
  const { patient, sessions, measurements } = record
  const [initial] = useState<VisitChoice>(() => (repeat && repeatVisit(sessions, measurements)) || EMPTY)
  const [chosen, setChosen] = useState(initial)
  const [started, setStarted] = useState<VisitChoice | null>(null)
  const [index, setIndex] = useState(0)
  const saver = useRef<VisitSaver | null>(null)
  const [ending, setEnding] = useState<'saving' | 'failed' | null>(null)

  const finish = async () => {
    setEnding('saving')
    try {
      const last = await saver.current!.finish()
      go({ screen: 'session', patientId: patient.id, sessionId: last.id, justSaved: true })
    } catch {
      setEnding('failed')
    }
  }

  const stop = () => {
    setStarted(null)
    setIndex(0)
  }

  const begin = (choice: VisitChoice) => {
    const known = [...sessions, ...(saver.current?.sessions ?? [])]
    const id = visitToContinue(known, choice.romType, dayOf(new Date().toISOString())) ?? crypto.randomUUID()
    saver.current = new VisitSaver(store, patient.id, choice.romType, { id, joints: jointsOf(choice.movements).map((g) => g.joint) })
  }

  if (started && ending) {
    return (
      <main className="page narrow">
        {ending === 'saving' ? (
          <p className="muted" role="status">
            {text.measure.saving}
          </p>
        ) : (
          <div role="alert">
            <p className="error">{text.measure.saveFailed}</p>
            <button className="button primary" onClick={() => void finish()}>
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
            void saver.current!.save(current.joint, readings)
            if (index + 1 < plan.length) setIndex(index + 1)
            else void finish()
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
        begin(choice)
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
