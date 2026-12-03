import { useRecords } from '../app/RecordsContext'
import { usePatientRecord, type PatientRecord } from '../app/usePatientRecord'
import { Flag } from '../components/records/Flag'
import { formatRange, movementName } from '../components/records/format'
import { LoadState } from '../components/records/LoadState'
import { ReadingForm } from '../components/records/ReadingForm'
import { href } from '../features/navigation/route'
import { latestPerMovement, romTypesUsed, sessionRows } from '../features/records/history'
import type { Measurement } from '../features/records/types'
import { formatDate, text } from '../text'

const T = text.report

function Cell({ m }: { m: Measurement | null }) {
  if (!m) return <td>–</td>
  return (
    <td>
      <span className="num">{formatRange(m.start, m.end)}</span> {m.limited && <Flag limited />}
    </td>
  )
}

/** Every reading, movement by movement, oldest first. */
function History({ record }: { record: PatientRecord }) {
  const { sessions, measurements } = record
  const oldestFirst = [...sessions].reverse()
  const movements = latestPerMovement(measurements)
  return (
    <>
      {movements.map(({ movement, romType }) => (
        <table key={`${movement}-${romType}`} className="ledger report-table">
          <caption>
            {movementName(movement)}, {text.romTypes[romType].name}
          </caption>
          <thead>
            <tr>
              <th scope="col">{text.profile.date}</th>
              <th scope="col">{T.left}</th>
              <th scope="col">{T.right}</th>
            </tr>
          </thead>
          <tbody>
            {oldestFirst
              .filter((s) => s.romType === romType)
              .map((s) => {
                const row = sessionRows(measurements.filter((m) => m.sessionId === s.id && m.movement === movement))[0]
                if (!row) return null
                return (
                  <tr key={s.id}>
                    <td>{formatDate(s.takenAt)}</td>
                    <Cell m={row.left} />
                    <Cell m={row.right} />
                  </tr>
                )
              })}
          </tbody>
        </table>
      ))}
    </>
  )
}

function ReportPage({ record }: { record: PatientRecord }) {
  const { store } = useRecords()
  const { patient, measurements } = record
  const types = romTypesUsed(measurements)
  return (
    <main className="page report">
      <div className="page-title no-print">
        <a className="back-link" href={href({ screen: 'patient', patientId: patient.id })}>
          {T.back}
        </a>
        <span className="grow" />
        <button className="button primary" onClick={() => window.print()}>
          {T.print}
        </button>
      </div>
      <h1 className="title">{T.title}</h1>
      <dl className="report-facts">
        <div>
          <dt>{T.patient}</dt>
          <dd>
            {patient.name}
            {patient.fileNumber && `, ${patient.fileNumber}`}
          </dd>
        </div>
        <div>
          <dt>{text.profile.affected}</dt>
          <dd>{text.sides[patient.affectedSide]}</dd>
        </div>
        <div>
          <dt>{T.therapist}</dt>
          <dd>{store.therapist.name}</dd>
        </div>
        <div>
          <dt>{T.printed}</dt>
          <dd>{formatDate(new Date().toISOString())}</dd>
        </div>
      </dl>
      {patient.notes && <p className="patient-notes">{patient.notes}</p>}

      {types.length === 0 && <p>{T.none}</p>}
      {types.map((t) => (
        <section key={t} className="keep-together">
          <h2>
            {T.latest}, {text.romTypes[t].name}
          </h2>
          <ReadingForm rows={latestPerMovement(measurements, t)} affected={patient.affectedSide} />
        </section>
      ))}
      {types.length > 0 && (
        <>
          <h2>{T.history}</h2>
          <History record={record} />
        </>
      )}
      <p className="muted small-print">{T.method}</p>
      <p className="signature">
        {T.signature}
        <span />
      </p>
    </main>
  )
}

/** The patient's readings for printing or saving as PDF from the browser. */
export function Report({ patientId }: { patientId: string }) {
  const loaded = usePatientRecord(patientId)
  return <LoadState loaded={loaded}>{(record) => <ReportPage record={record} />}</LoadState>
}
