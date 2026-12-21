import { BodyFigureContext } from '../components/records/bodyFigureContext'
import { figureOf } from '../features/records/bodyArt'
import { usePatientRecord, type PatientRecord } from '../app/usePatientRecord'
import { BodySheet } from '../components/records/BodySheet'
import { JointCards } from '../components/records/JointCards'
import { JointDetail } from '../components/records/JointDetail'
import { LoadState } from '../components/records/LoadState'
import { PatientActions, PatientHead, RepeatLink } from '../components/records/PatientHead'
import { patientText as T } from '../components/records/patientText'
import { Segmented } from '../components/records/Segmented'
import { SessionTable } from '../components/records/SessionTable'
import { jointHref, useNarrow, useOpenJoint } from '../components/records/usePatientView'
import { useSheetChoice } from '../components/records/useSheetChoice'
import { SimpleProfile } from '../components/records/SimpleProfile'
import { readSwitches } from '../features/display/displaySwitches'
import type { Side } from '../features/body/side'
import { href } from '../features/navigation/route'
import { sheetSummary } from '../features/records/patientSheet'
import { sheetLatest } from '../features/records/latestSummary'
import { ROM_TYPES } from '../features/records/types'
import { text } from '../text'
import './patient.css'

/** Under this width the sheet becomes one card per joint. */
const PHONE = 700
/** ?view=simple: the simpler page, one card per joint with today's numbers. */
const SIMPLE = typeof location !== 'undefined' && readSwitches(location.search).view === 'simple'

function Profile({ record }: { record: PatientRecord }) {
  const { patient, sessions, measurements } = record
  const phone = useNarrow(PHONE)
  const openJoint = useOpenJoint()
  const { used, romType, setRomType, side, setSideChoice, sheet, otherVisits, canSwitchSide } = useSheetChoice(measurements, patient.affectedSide)
  const summary = sheetSummary(sheet)
  const latest = sheetLatest(sheet)
  const patientHref = href({ screen: 'patient', patientId: patient.id })

  const switches = (
    <>
      {used.length > 0 && (
        <Segmented
          label={T.romType}
          name="rom-type"
          value={romType}
          onChange={setRomType}
          options={ROM_TYPES.map((t) => ({ value: t, label: text.romTypes[t].name, title: text.romTypes[t].long, disabled: !used.includes(t) }))}
        />
      )}
      {canSwitchSide && (
        <Segmented
          label={T.sideSwitch}
          name="sheet-side"
          value={side}
          onChange={setSideChoice}
          options={(['right', 'left'] as Side[]).map((s) => ({ value: s, label: T.sideTitle[s] }))}
        />
      )}
    </>
  )
  const visits = sessions.length > 0 && (
    <details className="pp-visits-all">
      <summary>
        {T.visitsTitle} ({sessions.length})
      </summary>
      <p className="pp-muted">{T.visitsHelp}</p>
      <SessionTable sessions={sessions} measurements={record.allMeasurements} />
    </details>
  )
  const empty = used.length === 0 && (
    <section className="pp-empty">
      <h2>{text.profile.noReadingsTitle}</h2>
      <p>{text.profile.noReadings}</p>
    </section>
  )
  const caption = T.sheetCaption(text.romTypes[romType].name, side)

  if (phone) {
    const group = openJoint ? sheet.groups.find((g) => g.joint === openJoint) : undefined
    return (
      <BodyFigureContext.Provider value={figureOf(patient)}>
      <main className="pp phone">
        {group ? (
          <JointDetail key={`${romType}-${side}-${group.joint}`} sheet={sheet} group={group} backHref={patientHref} backLabel={patient.name} />
        ) : (
          <>
            <PatientHead patient={patient} summary={summary} latest={latest}>
              {switches}
              {sessions.length > 0 && <RepeatLink patientId={patient.id} />}
            </PatientHead>
            {empty}
            <JointCards sheet={sheet} hrefFor={(joint) => jointHref(patientHref, joint)} />
            {visits}
          </>
        )}
        <div className="pp-bottom">
          <PatientActions patientId={patient.id} hasSessions={sessions.length > 0} only={group ? 'start' : 'report-start'} />
        </div>
      </main>
      </BodyFigureContext.Provider>
    )
  }

  return (
    <BodyFigureContext.Provider value={figureOf(patient)}>
    <main className="pp">
      <PatientHead patient={patient} summary={summary} latest={latest}>
        {switches}
        <span className="pp-acts">
          <PatientActions patientId={patient.id} hasSessions={sessions.length > 0} />
        </span>
      </PatientHead>
      {empty || <BodySheet key={`${romType}-${side}`} sheet={sheet} caption={caption} otherVisits={otherVisits} startJoint={openJoint} />}
      {visits}
    </main>
    </BodyFigureContext.Provider>
  )
}

/** One patient: the body and the record sheet side by side, linked; one card per joint on a phone. */
export function PatientProfile({ patientId }: { patientId: string }) {
  const loaded = usePatientRecord(patientId)
  return <LoadState loaded={loaded}>{(record) => (SIMPLE ? <SimpleProfile record={record} /> : <Profile record={record} />)}</LoadState>
}
