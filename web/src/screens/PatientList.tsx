import { useState } from 'react'
import { useRecords } from '../app/RecordsContext'
import { useLoad } from '../app/useLoad'
import { WordBadge } from '../components/records/Flag'
import { limitedNow } from '../features/records/sessionPlan'
import type { Patient } from '../features/records/types'
import { daysAgo, formatDate, text } from '../text'

const T = text.patients

const matches = (p: Patient, q: string) => `${p.name} ${p.fileNumber}`.toLowerCase().includes(q.trim().toLowerCase())

function Status({ limited, measured }: { limited: number; measured: number }) {
  if (measured === 0) return <WordBadge tone="none">{T.noReadings}</WordBadge>
  return limited ? <WordBadge tone="limit">{T.limited(limited)}</WordBadge> : <WordBadge tone="ok">{T.withinNormal}</WordBadge>
}

/** All of this therapist's patients, with a search and the latest status of each. */
export function PatientList() {
  const { store, isDemo, addDemoPatients } = useRecords()
  const [query, setQuery] = useState('')
  const { data, error, reload } = useLoad(async () => {
    const patients = await store.listPatients()
    const status = await Promise.all(patients.map(async (p) => limitedNow(await store.listMeasurements(p.id))))
    return patients.map((patient, i) => ({ patient, status: status[i] }))
  }, store.therapist.id)

  if (error) return <p className="page error">{text.app.loadFailed}</p>
  if (!data) return <p className="page muted">{text.app.loading}</p>
  const shown = data.filter((row) => matches(row.patient, query))

  return (
    <main className="page">
      <div className="page-title">
        <h1 className="title">{T.title}</h1>
        {data.length > 0 && (
          <input
            type="search"
            className="search"
            placeholder={T.search}
            aria-label={T.search}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        )}
        <a className="button primary" href="#/patients/new">
          {T.add}
        </a>
      </div>

      {data.length === 0 ? (
        <section className="empty sheet">
          <h2>{T.emptyTitle}</h2>
          <p>{T.emptyLead}</p>
          <div className="actions">
            <a className="button primary" href="#/patients/new">
              {T.add}
            </a>
            {isDemo && (
              <button className="button" onClick={() => addDemoPatients().then(reload)}>
                {T.addDemo}
              </button>
            )}
          </div>
        </section>
      ) : shown.length === 0 ? (
        <p className="muted">{T.noMatch(query)}</p>
      ) : (
        <table className="ledger patients">
          <thead>
            <tr>
              <th scope="col">{T.name}</th>
              <th scope="col">{T.side}</th>
              <th scope="col">{T.lastSession}</th>
              <th scope="col">{T.latest}</th>
            </tr>
          </thead>
          <tbody>
            {shown.map(({ patient: p, status }) => (
              <tr key={p.id}>
                <td>
                  <a className="row-link" href={`#/patients/${encodeURIComponent(p.id)}`}>
                    <span className="patient-name">{p.name}</span>
                  </a>
                  {p.fileNumber && <span className="sub">{p.fileNumber}</span>}
                </td>
                <td data-label={T.side}>{text.sides[p.affectedSide]}</td>
                <td data-label={T.lastSession}>
                  {p.lastSessionAt ? (
                    <>
                      {formatDate(p.lastSessionAt)}
                      <span className="sub">{daysAgo(p.lastSessionAt)}</span>
                    </>
                  ) : (
                    <span className="muted">{T.none}</span>
                  )}
                </td>
                <td data-label={T.latest}>
                  <Status {...status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="quiet-link">
        <a href="#/measure">{T.quickMeasure}</a> <span className="muted">{T.quickMeasureHelp}</span>
      </p>
    </main>
  )
}
