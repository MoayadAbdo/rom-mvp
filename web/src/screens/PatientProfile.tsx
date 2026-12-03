import { useState } from 'react'
import { usePatientRecord, type PatientRecord } from '../app/usePatientRecord'
import { LoadState } from '../components/records/LoadState'
import { movementName } from '../components/records/format'
import { ReadingForm } from '../components/records/ReadingForm'
import { SessionTable } from '../components/records/SessionTable'
import { TrendChart } from '../components/records/TrendChart'
import { href } from '../features/navigation/route'
import { latestPerMovement, romTypesUsed } from '../features/records/history'
import type { RomType } from '../features/records/types'
import type { MovementId } from '../features/movements/types'
import { formatDate, text } from '../text'

const T = text.profile

function Readings({ record }: { record: PatientRecord }) {
  const { patient, measurements } = record
  const types = romTypesUsed(measurements)
  const [romType, setRomType] = useState<RomType>(types[0] ?? 'AROM')
  const rows = latestPerMovement(measurements, romType)
  // Every row has at least one reading with an end value, so each can be charted.
  const charted = rows
  const [picked, setPicked] = useState<MovementId | null>(null)
  const movement = charted.find((r) => r.movement === picked)?.movement ?? charted[0]?.movement

  if (types.length === 0) {
    return (
      <section className="empty sheet">
        <h2>{T.noReadingsTitle}</h2>
        <p>{T.noReadings}</p>
      </section>
    )
  }
  return (
    <>
      <div className="section-head">
        <h2>{T.latest}</h2>
        {types.length > 1 && (
          <div className="segmented small" role="radiogroup" aria-label={T.type}>
            {types.map((t) => (
              <label key={t}>
                <input type="radio" name="rom-type" checked={romType === t} onChange={() => setRomType(t)} />
                <span>{text.romTypes[t].name}</span>
              </label>
            ))}
          </div>
        )}
        {types.length === 1 && <span className="muted">{text.romTypes[romType].name}</span>}
      </div>
      <ReadingForm rows={rows} affected={patient.affectedSide} caption={`${T.latest}, ${text.romTypes[romType].name}`} />

      {movement && (
        <>
          <div className="section-head">
            <h2>{T.progress}</h2>
            <label className="inline-field">
              <span className="visually-hidden">{T.progressMovement}</span>
              <select value={movement} onChange={(e) => setPicked(e.target.value as MovementId)}>
                {charted.map((r) => (
                  <option key={r.movement} value={r.movement}>
                    {movementName(r.movement)}
                  </option>
                ))}
              </select>
            </label>
            <span className="muted">{T.progressHelp}</span>
          </div>
          <div className="sheet chart-sheet">
            <TrendChart measurements={measurements} movement={movement} romType={romType} />
          </div>
        </>
      )}
    </>
  )
}

function Profile({ record }: { record: PatientRecord }) {
  const { patient, sessions, measurements } = record
  const id = patient.id
  return (
    <main className="page">
      <a className="back-link" href="#/patients">
        {text.app.backToPatients}
      </a>
      <div className="page-title">
        <h1 className="title">{patient.name}</h1>
        <a className="button" href={href({ screen: 'edit-patient', patientId: id })}>
          {T.edit}
        </a>
        {sessions.length > 0 && (
          <a className="button" href={href({ screen: 'report', patientId: id })}>
            {T.report}
          </a>
        )}
        {sessions.length > 0 && (
          <a className="button" href={href({ screen: 'start-session', patientId: id, repeat: true })}>
            {T.repeat}
          </a>
        )}
        <a className="button primary" href={href({ screen: 'start-session', patientId: id, repeat: false })}>
          {T.start}
        </a>
      </div>
      <p className="facts">
        {patient.fileNumber && (
          <span>
            {T.file} <b>{patient.fileNumber}</b>
          </span>
        )}
        <span>
          {T.affected} <b>{text.sides[patient.affectedSide]}</b>
        </span>
        <span>
          {T.since} <b>{formatDate(patient.createdAt)}</b>
        </span>
        <span>{T.sessions(sessions.length)}</span>
      </p>
      {patient.notes && <p className="patient-notes">{patient.notes}</p>}

      <Readings record={record} />

      {sessions.length > 0 && (
        <>
          <h2>{T.sessionsTitle}</h2>
          <SessionTable sessions={sessions} measurements={measurements} />
        </>
      )}
    </main>
  )
}

/** One patient: details, latest reading per movement and side, progress, and sessions. */
export function PatientProfile({ patientId }: { patientId: string }) {
  const loaded = usePatientRecord(patientId)
  return <LoadState loaded={loaded}>{(record) => <Profile record={record} />}</LoadState>
}
