import { useState } from 'react'
import { go } from '../app/navigation'
import { useRecords } from '../app/RecordsContext'
import { usePatientRecord, type PatientRecord } from '../app/usePatientRecord'
import { ChangeList } from '../components/records/ChangeList'
import { ConfirmInline } from '../components/records/ConfirmInline'
import { movementName } from '../components/records/format'
import { LoadState } from '../components/records/LoadState'
import { ReadingForm, type FormRow } from '../components/records/ReadingForm'
import { href } from '../features/navigation/route'
import { JOINTS } from '../features/movements/joints'
import { changeHeadline, changesSince } from '../features/records/changes'
import { earlierTries } from '../features/records/earlierTries'
import { sessionRows } from '../features/records/history'
import type { Measurement } from '../features/records/types'
import { visitOf } from '../features/records/visits'
import { formatDate, formatDateTime, text } from '../text'
import { patientLatest, type LatestSummary } from '../features/records/latestSummary'
import { dayOf } from '../features/records/patientSheet'
import { latestLine } from '../components/records/summaryLine'
import { WordBadge } from '../components/records/Flag'
import './summary.css'

const T = text.summary
const jointName = (id: string) => JOINTS.find((j) => j.id === id)?.name ?? id

/** The headline in words before numbers: what became normal or limited, and how many are limited. */
function Headline({ changes, latest }: { changes: ReturnType<typeof changesSince>; latest: LatestSummary | null }) {
  const head = changeHeadline(changes)
  if (head.total === 0) return null
  const good = head.nowNormal.length > 0
  return (
    <p className={`headline ${good ? 'good' : ''}`}>
      {head.nowNormal.map((c) => (
        <b key={`n-${c.movement}-${c.side}`}>{T.nowNormal(movementName(c.movement))} </b>
      ))}
      {head.nowLimited.map((c) => (
        <b key={`l-${c.movement}-${c.side}`}>{T.nowLimited(movementName(c.movement))} </b>
      ))}
      {latest ? latestLine(latest) : T.limitedCount(head.limited, head.total, head.limitedBefore)}
    </p>
  )
}

function Summary({ record, sessionId, justSaved, reload }: { record: PatientRecord; sessionId: string; justSaved: boolean; reload: () => void }) {
  const { store } = useRecords()
  const { patient, sessions, measurements, allMeasurements } = record
  const session = sessions.find((s) => s.id === sessionId)
  const [note, setNote] = useState(session?.notes ?? '')
  const [noteSaved, setNoteSaved] = useState(false)
  const [asking, setAsking] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  if (!session) return <p className="page">{text.app.notFound}</p>

  // This session's own readings, also when it is an earlier try; the summaries use the newest tries only.
  const own = allMeasurements.filter((m) => m.sessionId === session.id)
  const earlier = earlierTries(sessions)
  // The top of the page is the whole visit (every joint saved that day, this type); the readings below are this session's.
  const visit = visitOf(sessions, session).filter((s) => s.romType === session.romType)
  const visitIds = new Set(visit.map((s) => s.id))
  const visitReadings = measurements.filter((m) => visitIds.has(m.sessionId))
  const rows: FormRow[] = sessionRows(own).map((r) => ({
    movement: r.movement,
    left: r.left && { latest: r.left, previous: null },
    right: r.right && { latest: r.right, previous: null },
  }))
  const changes = changesSince(visitReadings, measurements)
  // The same summary as the list and the patient page, as of this visit's day and type.
  const latest = patientLatest(measurements, patient.affectedSide, { asOf: dayOf(session.takenAt), romType: session.romType })
  const sides = [...new Set(visitReadings.map((m) => m.side))]
  const sideWords = text.sessionStart.sideWords[sides.length === 1 ? sides[0] : 'both']
  const sources = [...new Set(own.map((m) => m.normal?.source).filter(Boolean))].join(', ')
  const others = visit.filter((s) => s.id !== session.id)
  const back = href({ screen: 'patient', patientId: patient.id })
  const facts = T.facts(
    formatDate(session.takenAt),
    text.romTypes[session.romType].long,
    sideWords,
    new Set(visitReadings.map((m) => m.movement)).size,
    store.therapist.name,
  )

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
    setDeleting(true)
    try {
      await store.deleteSession(session.id)
      go({ screen: 'patient', patientId: patient.id })
    } catch {
      setProblem(T.deleteFailed)
      setDeleting(false)
    }
  }

  return (
    <main className="page summary">
      <a className="back-link no-print" href={back}>
        {patient.name}
      </a>
      <header className="summary-head">
        {justSaved ? (
          <h1 className="title saved-title" role="status">
            <svg width="28" height="28" viewBox="0 0 26 26" aria-hidden="true">
              <circle cx="13" cy="13" r="12" fill="var(--color-ok)" />
              <path d="M7.5 13.5l3.6 3.6 7.4-7.8" stroke="var(--color-paper-2)" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            {T.savedTo(patient.name)}
          </h1>
        ) : (
          <h1 className="title">{T.title}</h1>
        )}
        <p className="muted">
          {facts} {earlier.has(session.id) && <WordBadge tone="none">{text.profile.earlierTry}</WordBadge>}
        </p>
        {others.length > 0 && (
          <p className="same-visit">
            {T.sameVisit}{' '}
            {others.map((s, i) => (
              <span key={s.id}>
                {i > 0 && ', '}
                <a href={href({ screen: 'session', patientId: patient.id, sessionId: s.id, justSaved: false })}>{jointName(s.joint)}</a>
                {earlier.has(s.id) && <> <WordBadge tone="none">{text.profile.earlierTry}</WordBadge></>}
              </span>
            ))}
          </p>
        )}
      </header>

      {changes.length === 0 ? (
        <p className="muted">{T.empty}</p>
      ) : (
        <>
          <Headline changes={changes} latest={latest} />
          <ChangeList changes={changes} withSides={sides.length > 1} />
        </>
      )}

      <div className="actions summary-actions no-print">
        <a className="button" href={href({ screen: 'report', patientId: patient.id })}>
          {T.print}
        </a>
        <a className="button" href={href({ screen: 'start-session', patientId: patient.id, repeat: false })}>
          {T.another}
        </a>
        <a className="button primary" href={back}>
          {T.done(patient.name)}
        </a>
      </div>

      {rows.length > 0 && (
        <section aria-labelledby="readings-title">
          <h2 id="readings-title">{T.readingsOf(jointName(session.joint), formatDateTime(session.takenAt))}</h2>
          <ReadingForm rows={rows} affected={patient.affectedSide} onFlag={flag} caption={T.readingsOf(jointName(session.joint), formatDateTime(session.takenAt))} />
          <p className="muted small-print">
            {T.flagRule} {sources && T.source(sources)}
          </p>
        </section>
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
        <span className="saved" role="status">
          {noteSaved && T.noteSaved}
        </span>
        {!asking && (
          <button className="button quiet danger-text push-end" onClick={() => setAsking(true)}>
            {T.delete}
          </button>
        )}
      </div>
      {asking && (
        <ConfirmInline
          title={T.deleteAsk}
          what={T.deleteWhat(own.length)}
          keepLabel={T.keep}
          confirmLabel={T.delete}
          onKeep={() => {
            setAsking(false)
            setProblem(null)
          }}
          onConfirm={remove}
          busy={deleting}
          problem={problem}
        />
      )}
      <p className="print-only">
        {text.report.therapist}: {text.app.signedName(store.therapist.name)}. {formatDate(session.takenAt)}
      </p>
    </main>
  )
}

/** One session's readings: saved to the record, what changed since last time, flags and a note. */
export function SessionSummary({ patientId, sessionId, justSaved }: { patientId: string; sessionId: string; justSaved: boolean }) {
  const loaded = usePatientRecord(patientId)
  return (
    <LoadState loaded={loaded}>
      {(record) => <Summary record={record} sessionId={sessionId} justSaved={justSaved} reload={loaded.reload} />}
    </LoadState>
  )
}
