import { useRef, useState } from 'react'
import { useRecords } from '../app/RecordsContext'
import { useLoad } from '../app/useLoad'
import { ConfirmInline } from '../components/records/ConfirmInline'
import { PatientRow, type PatientRowData } from '../components/records/PatientRow'
import { usePatientRemoval } from '../components/records/usePatientRemoval'
import { href } from '../features/navigation/route'
import { limitedPoints } from '../features/records/bodyStatus'
import { patientLatest } from '../features/records/latestSummary'
import type { Patient } from '../features/records/types'
import { text } from '../text'
import './patientList.css'
import { currentReadings, currentSessions } from '../features/records/earlierTries'

const T = text.patients

const matches = (p: Patient, q: string) => `${p.name} ${p.fileNumber}`.toLowerCase().includes(q.trim().toLowerCase())

const SEEDED = 'rom-patients-loaded:'
/** Made-up patients being added for a therapist right now. */
const filling = new Map<string, Promise<void>>()

/** True the first time this therapist's list opens on this device (then remembered). */
function firstVisit(therapistId: string): boolean {
  try {
    if (localStorage.getItem(SEEDED + therapistId)) return false
    localStorage.setItem(SEEDED + therapistId, '1')
    return true
  } catch {
    return false
  }
}

/** All of this therapist's patients: welcome, search, add, and remove that asks first and can be undone. */
export function PatientList() {
  const { store, addDemoPatients } = useRecords()
  const [query, setQuery] = useState('')
  const search = useRef<HTMLInputElement>(null)
  const { data, error, reload } = useLoad(async (): Promise<PatientRowData[]> => {
    let patients = await store.listPatients()
    // A new account starts with the made-up patients, once; removing them all later leaves it empty.
    if (patients.length === 0) {
      const id = store.therapist.id
      // The list can load twice at once (React's development check): both wait for the same filling.
      if (!filling.has(id) && firstVisit(id)) filling.set(id, addDemoPatients())
      if (filling.has(id)) {
        await filling.get(id)
        patients = await store.listPatients()
      }
    }
    return Promise.all(
      patients.map(async (patient) => {
        const [all, sessions] = await Promise.all([store.listMeasurements(patient.id), store.listSessions(patient.id)])
        // A joint measured again in a visit counts once: its newest try.
        const measurements = currentReadings(sessions, all)
        return { patient, summary: patientLatest(measurements, patient.affectedSide), marks: limitedPoints(measurements), sessions: currentSessions(sessions).length, readings: measurements.length }
      }),
    )
  }, store.therapist.id)
  const removal = usePatientRemoval((id) => store.deletePatient(id), reload)

  if (error) return <p className="page error">{text.app.loadFailed}</p>
  if (!data) return <p className="page muted">{text.app.loading}</p>
  // A patient being removed leaves the list at once; Undo brings the row back.
  const shown = data.filter((row) => matches(row.patient, query) && row.patient.id !== removal.waiting?.id)

  return (
    <main className="page patients">
      <h1 className="title">{T.welcome(store.therapist.name)}</h1>
      <p className="lead">{T.count(data.length)}</p>

      <div className="pl-tools">
        {data.length > 0 && (
          <label className="search">
            <span className="visually-hidden">{T.search}</span>
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" strokeWidth="1.6" />
              <path d="M11 11l3.5 3.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
            <input ref={search} type="search" placeholder={T.search} value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>
        )}
        <a className="button primary" href={href({ screen: 'new-patient' })}>
          {T.add}
        </a>
      </div>
      <p className="saved pl-undo" role="status">
        {removal.waiting && (
          <>
            {T.removed(removal.waiting.name)}{' '}
            <button type="button" className="link-button" onClick={removal.undo}>
              {T.undo}
            </button>
          </>
        )}
        {removal.problem && <span className="error">{T.removeFailed}</span>}
      </p>

      {data.length === 0 ? (
        <section className="empty sheet">
          <h2>{T.emptyTitle}</h2>
          <p>{T.emptyLead}</p>
          <div className="actions">
            <a className="button primary" href={href({ screen: 'new-patient' })}>
              {T.add}
            </a>
          </div>
        </section>
      ) : shown.length === 0 ? (
        <p className="muted">{T.noMatch(query)}</p>
      ) : (
        <table className="ledger patient-list">
          <thead>
            <tr>
              <th scope="col">
                <span className="visually-hidden">{T.latest}</span>
              </th>
              <th scope="col">{T.name}</th>
              <th scope="col">{T.reason}</th>
              <th scope="col">{T.side}</th>
              <th scope="col">{T.lastSession}</th>
              <th scope="col">{T.latest}</th>
              <th scope="col">
                <span className="visually-hidden">{T.actions}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {shown.map((row) =>
              removal.asking === row.patient.id ? (
                <tr key={row.patient.id} className="pl-ask">
                  <td colSpan={7}>
                    <ConfirmInline
                      title={T.removeAsk(row.patient.name)}
                      what={T.removeWhat(row.sessions, row.readings)}
                      keepLabel={T.keep(row.patient.name)}
                      confirmLabel={T.confirmRemove(row.patient.name)}
                      onKeep={removal.keep}
                      onConfirm={() => {
                        void removal.confirm(row.patient)
                        search.current?.focus()
                      }}
                    />
                  </td>
                </tr>
              ) : (
                <PatientRow key={row.patient.id} row={row} focusMenu={removal.kept === row.patient.id} onRemove={() => removal.ask(row.patient.id)} />
              ),
            )}
          </tbody>
        </table>
      )}
      <p className="quiet-link">
        <a href="#/measure">{T.quickMeasure}</a> <span className="muted">{T.quickMeasureHelp}</span>
      </p>
    </main>
  )
}
