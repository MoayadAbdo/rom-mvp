import type { ReactNode } from 'react'
import type { LatestSummary } from '../../features/records/latestSummary'
import { href } from '../../features/navigation/route'
import type { SheetSummary } from '../../features/records/patientSheet'
import type { Patient } from '../../features/records/types'
import { text } from '../../text'
import { patientText as T } from './patientText'
import { latestLine } from './summaryLine'
import '../../screens/patient.css'

interface HeadProps {
  patient: Patient
  /** Better than at the first visit, for the sheet's side. */
  summary: SheetSummary | null
  /** The one summary every screen shows (features/records/latestSummary). */
  latest: LatestSummary | null
  /** The type and side switches, and on a laptop the actions. */
  children?: ReactNode
}

/** Name, file, reason and affected side, with a line on how the patient is doing. */
export function PatientHead({ patient, summary, latest, children }: HeadProps) {
  return (
    <header className="pp-head">
      <div className="pp-head-text">
        <a className="pp-crumb" href={href({ screen: 'patients' })}>
          {text.app.backToPatients}
        </a>
        <div className="pp-name-row">
          <h1 className="pp-title">{patient.name}</h1>
          <a className="pp-edit" href={href({ screen: 'edit-patient', patientId: patient.id })}>
            {T.edit}
            <span className="visually-hidden"> {patient.name}</span>
          </a>
        </div>
        <p className="pp-facts">
          {patient.fileNumber && <span>{T.file(patient.fileNumber)} </span>}
          {patient.notes && <span>{patient.notes} </span>}
          <span>{T.affected(text.sides[patient.affectedSide])}</span>
        </p>
        {latest && summary && (
          <p className="pp-sum">
            {latestLine(latest)} {summary.compared > 0 && T.better(summary.better, summary.compared)}
          </p>
        )}
      </div>
      {children && <div className="pp-head-acts">{children}</div>}
    </header>
  )
}

interface ActionProps {
  patientId: string
  /** Report and repeat need a saved visit. */
  hasSessions: boolean
  /** Report and repeat too, or only "Start a visit". */
  only?: 'start' | 'report-start' | 'all'
}

/** Report, repeat the last visit, and start a visit. */
export function PatientActions({ patientId, hasSessions, only = 'all' }: ActionProps) {
  return (
    <>
      {hasSessions && only !== 'start' && (
        <a className="pp-btn" href={href({ screen: 'report', patientId })}>
          {T.report}
        </a>
      )}
      {hasSessions && only === 'all' && (
        <a className="pp-btn" href={href({ screen: 'start-session', patientId, repeat: true })}>
          {T.repeat}
        </a>
      )}
      <a className="pp-btn main" href={href({ screen: 'start-session', patientId, repeat: false })}>
        {T.start}
      </a>
    </>
  )
}

/** "Repeat last visit" as a quiet link, where there is no room for a third button. */
export function RepeatLink({ patientId }: { patientId: string }) {
  return (
    <a className="pp-link" href={href({ screen: 'start-session', patientId, repeat: true })}>
      {T.repeat}
    </a>
  )
}
