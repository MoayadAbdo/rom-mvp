import { BodyFigureContext } from '../components/records/bodyFigureContext'
import { figureOf } from '../features/records/bodyArt'
import { useRecords } from '../app/RecordsContext'
import { usePatientRecord, type PatientRecord } from '../app/usePatientRecord'
import { BodyMap } from '../components/records/BodyMap'
import { Brand } from '../components/records/Brand'
import { WordBadge } from '../components/records/Flag'
import { LoadState } from '../components/records/LoadState'
import { ReportSheet } from '../components/records/ReportSheet'
import { href } from '../features/navigation/route'
import { romTypesUsed } from '../features/records/history'
import { bodyStatus, buildSheet, sheetSide, sheetSummary, unmeasuredJoints, visitDays, type Sheet } from '../features/records/patientSheet'
import { inUnfinishedVisit, lastVisit, unfinishedVisits } from '../features/records/visits'
import type { Measurement, Patient, RomType } from '../features/records/types'
import { formatDate, formatShortDate, text } from '../text'
import { sheetLatest } from '../features/records/latestSummary'
import { latestLine } from '../components/records/summaryLine'
import './report.css'

const T = text.report

/** One sheet per type, on the affected side; with both sides affected, the other side gets its own when it has visits too. */
function sheetsFor(patient: Patient, measurements: Measurement[]): { romType: RomType; sheet: Sheet }[] {
  return romTypesUsed(measurements).flatMap((romType) => {
    const side = sheetSide(measurements, romType, patient.affectedSide)
    const main = buildSheet(measurements, romType, side)
    const both = patient.affectedSide === 'both' && visitDays(measurements, romType, main.other) > 1
    const sheets = [{ romType, sheet: main }]
    if (both) sheets.push({ romType, sheet: buildSheet(measurements, romType, main.other) })
    return sheets.filter((s) => s.sheet.groups.length > 0)
  })
}

function ReportPage({ record }: { record: PatientRecord }) {
  const { store } = useRecords()
  const { patient, sessions, measurements } = record
  const sheets = sheetsFor(patient, measurements)
  const visit = lastVisit(sessions)
  const unfinished = unfinishedVisits(sessions)
  const visitIds = new Set(visit.map((s) => s.id))
  const visitSides = [...new Set(measurements.filter((m) => visitIds.has(m.sessionId)).map((m) => m.side))]
  const main = sheets[0]?.sheet
  const summary = main && sheetSummary(main)
  const latest = main ? sheetLatest(main) : null
  const firstDay = main?.visits[0]
  const missing = main ? unmeasuredJoints(main) : []
  const therapist = text.app.signedName(store.therapist.name)

  return (
    <BodyFigureContext.Provider value={figureOf(patient)}>
    <main className="page report-page">
      <div className="report-tools no-print">
        <a className="back-link" href={href({ screen: 'patient', patientId: patient.id })}>
          {T.back}
        </a>
        <button className="button primary" onClick={() => window.print()}>
          {T.print}
        </button>
      </div>

      <article className="a4">
        <header className="rp-top">
          <Brand>{T.title}</Brand>
          <span className="muted">{T.printedOn(formatDate(new Date().toISOString()))}</span>
        </header>

        <div className="rp-head">
          <div>
            <h1 className="rp-name">{patient.name}</h1>
            <dl className="rp-meta">
              {patient.fileNumber && (
                <>
                  <dt>{T.file}</dt>
                  <dd>{patient.fileNumber}</dd>
                </>
              )}
              <dt>{T.therapist}</dt>
              <dd>{therapist}</dd>
              {patient.notes && (
                <>
                  <dt>{T.reason}</dt>
                  <dd>{patient.notes}</dd>
                </>
              )}
              <dt>{T.affected}</dt>
              <dd>{text.sides[patient.affectedSide]}</dd>
              {visit.length > 0 && (
                <>
                  <dt>{T.lastVisit}</dt>
                  <dd>
                    {T.visitLine(
                      formatDate(visit[visit.length - 1].takenAt),
                      text.romTypes[visit[visit.length - 1].romType].long,
                      text.sessionStart.sideWords[visitSides.length === 1 ? visitSides[0] : 'both'],
                    )}{' '}
                    {visit.some((s) => inUnfinishedVisit(s, unfinished)) && <WordBadge tone="none">{text.profile.notFinished}</WordBadge>}
                  </dd>
                </>
              )}
            </dl>
            {main && summary && latest && (
              <p className="rp-sum">
                {latestLine(latest)}{' '}
                {summary.compared > 0 && firstDay && T.better(summary.better, summary.compared, formatShortDate(`${firstDay}T12:00:00`))}
              </p>
            )}
          </div>
          {main && (
            <figure className="rp-body">
              <BodyMap status={bodyStatus(main)} view="upper" />
              <figcaption>
                {T.body}
                {missing.length > 0 && <span className="sub">{T.notMeasured(missing.map((j) => T.joints[j]).join(', '))}</span>}
              </figcaption>
            </figure>
          )}
        </div>

        {sheets.length === 0 && <p>{T.none}</p>}
        {sheets.map(({ romType, sheet }) => (
          <section key={`${romType}-${sheet.side}`} className="rp-section">
            {(sheets.length > 1 || romType !== 'AROM') && <h2>{T.typeTitle(text.romTypes[romType].long)}</h2>}
            {/* Scrolls sideways on a phone; focusable so the keyboard can scroll it too. */}
            <div className="rp-scroll" role="region" tabIndex={0} aria-label={`${T.typeTitle(text.romTypes[romType].long)}, ${T.sideEach(text.sides[sheet.side])}`}>
              <ReportSheet sheet={sheet} caption={`${T.typeTitle(text.romTypes[romType].long)}, ${T.sideEach(text.sides[sheet.side])}`} />
            </div>
          </section>
        ))}

        <footer className="rp-bot">
          <div className="rp-sign">
            <span className="line" />
            {T.signature}
            <span className="sub">{therapist}</span>
          </div>
          <div className="rp-sign">
            <span className="line" />
            {T.date}
          </div>
        </footer>
        <p className="rp-foot">{T.method}</p>
      </article>
    </main>
    </BodyFigureContext.Provider>
  )
}

/** The patient's sheet as an A4 page, to print or save as PDF from the browser; reads in black and white. */
export function Report({ patientId }: { patientId: string }) {
  const loaded = usePatientRecord(patientId)
  return <LoadState loaded={loaded}>{(record) => <ReportPage record={record} />}</LoadState>
}
