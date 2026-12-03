import { useState } from 'react'
import { go } from '../app/navigation'
import { useRecords } from '../app/RecordsContext'
import { usePatientRecord, type PatientRecord } from '../app/usePatientRecord'
import { LoadState } from '../components/records/LoadState'
import { ReadingForm, type FormRow } from '../components/records/ReadingForm'
import { href } from '../features/navigation/route'
import { JOINTS } from '../features/movements/joints'
import { sessionRows } from '../features/records/history'
import type { Measurement } from '../features/records/types'
import { formatDateTime, text } from '../text'

const T = text.summary

function Summary({ record, sessionId, justSaved, reload }: { record: PatientRecord; sessionId: string; justSaved: boolean; reload: () => void }) {
  const { store } = useRecords()
  const { patient, sessions, measurements } = record
  const session = sessions.find((s) => s.id === sessionId)
  const [note, setNote] = useState(session?.notes ?? '')
  const [noteSaved, setNoteSaved] = useState(false)
  if (!session) return <p className="page">{text.app.notFound}</p>

  const own = measurements.filter((m) => m.sessionId === session.id)
  const rows: FormRow[] = sessionRows(own).map((r) => ({
    movement: r.movement,
    left: r.left && { latest: r.left, previous: null },
    right: r.right && { latest: r.right, previous: null },
  }))
  const sources = [...new Set(own.map((m) => m.normal?.source).filter(Boolean))].join(', ')
  const joint = JOINTS.find((j) => j.id === session.joint)?.name ?? session.joint
  const back = href({ screen: 'patient', patientId: patient.id })

  const flag = async (m: Measurement, limited: boolean) => {
    await store.updateMeasurement(m.id, { limited })
    reload()
  }
  const saveNote = async () => {
    await store.updateSessionNotes(session.id, note)
    setNoteSaved(true)
    reload()
  }
  const remove = async () => {
    if (!confirm(T.deleteConfirm)) return
    await store.deleteSession(session.id)
    go({ screen: 'patient', patientId: patient.id })
  }

  return (
    <main className="page">
      <a className="back-link no-print" href={back}>
        {patient.name}
      </a>
      <div className="page-title">
        <h1 className="title">{T.title}</h1>
        <button className="button no-print" onClick={() => window.print()}>
          {T.print}
        </button>
        <a className="button no-print" href={href({ screen: 'start-session', patientId: patient.id, repeat: false })}>
          {T.another}
        </a>
        <a className="button primary no-print" href={back}>
          {T.done}
        </a>
      </div>
      <p className="facts">
        <span>
          <b>{patient.name}</b>
          {patient.fileNumber && `, ${patient.fileNumber}`}
        </span>
        <span>
          {joint}, <b>{text.romTypes[session.romType].name}</b>
        </span>
        <span>{formatDateTime(session.takenAt)}</span>
        <span className="print-only">
          {text.report.therapist}: {store.therapist.name}
        </span>
        {justSaved && (
          <span className="saved no-print" role="status">
            {T.saved}
          </span>
        )}
      </p>

      <h2>{T.readings}</h2>
      {rows.length === 0 ? (
        <p className="muted">{T.empty}</p>
      ) : (
        <>
          <ReadingForm rows={rows} affected={patient.affectedSide} onFlag={flag} caption={T.readings} />
          <p className="muted small-print">
            {T.flagRule} {sources && T.source(sources)}
          </p>
        </>
      )}

      <h2>
        <label htmlFor="session-note">{T.note}</label>
      </h2>
      <textarea
        id="session-note"
        className="note-field"
        value={note}
        maxLength={2000}
        placeholder={T.notePlaceholder}
        onChange={(e) => {
          setNote(e.target.value)
          setNoteSaved(false)
        }}
      />
      <div className="actions no-print">
        <button className="button" onClick={saveNote} disabled={note === session.notes}>
          {T.saveNote}
        </button>
        {noteSaved && <span className="saved" role="status">{T.noteSaved}</span>}
        <button className="button danger push-end" onClick={remove}>
          {T.delete}
        </button>
      </div>
    </main>
  )
}

/** One session's readings: degrees, normal range, side and limitation, with a note. Printable. */
export function SessionSummary({ patientId, sessionId, justSaved }: { patientId: string; sessionId: string; justSaved: boolean }) {
  const loaded = usePatientRecord(patientId)
  return (
    <LoadState loaded={loaded}>
      {(record) => <Summary record={record} sessionId={sessionId} justSaved={justSaved} reload={loaded.reload} />}
    </LoadState>
  )
}
