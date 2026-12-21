import { useRef, useState } from 'react'
import type { PatientRecord } from '../../app/usePatientRecord'
import type { Side } from '../../features/body/side'
import type { MovementId } from '../../features/movements/types'
import { href } from '../../features/navigation/route'
import { figureOf } from '../../features/records/bodyArt'
import type { BodyJoint, BodyPoint } from '../../features/records/bodyJoints'
import { bodyStatus } from '../../features/records/patientSheet'
import { chartMovement, chartRow, lastVisitSummary } from '../../features/records/simpleView'
import { sheetLatest } from '../../features/records/latestSummary'
import { latestLine } from './summaryLine'
import { ROM_TYPES } from '../../features/records/types'
import { text } from '../../text'
import { BodyFigureContext } from './bodyFigureContext'
import { BodyMap } from './BodyMap'
import { patientText as T } from './patientText'
import { RecordSheet } from './RecordSheet'
import { Segmented } from './Segmented'
import { SessionTable } from './SessionTable'
import { SimpleJointCard } from './SimpleJointCard'
import { SimpleProgress } from './SimpleProgress'
import { useSheetChoice } from './useSheetChoice'
import '../../screens/patient.css'
import '../../screens/simple.css'

const smooth = (): ScrollBehavior =>
  typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'

/**
 * The simpler patient page (?view=simple): the name, one plain line and one big "Start a visit";
 * the body, one card per joint with today's numbers, and the progress chart beside them (a tap on a
 * movement puts it on the chart); the full sheet behind "See all visits".
 */
export function SimpleProfile({ record }: { record: PatientRecord }) {
  const { patient, sessions, measurements } = record
  const { used, romType, setRomType, side, setSideChoice, sheet, canSwitchSide } = useSheetChoice(measurements, patient.affectedSide)
  const [chosen, setChosen] = useState<MovementId | null>(null)
  const [picked, setPicked] = useState<BodyJoint | null>(null)
  const cards = useRef(new Map<BodyJoint, HTMLElement>())
  const chartBox = useRef<HTMLDivElement>(null)
  const summary = lastVisitSummary(sheet)
  const latest = sheetLatest(sheet)
  const hasSessions = sessions.length > 0
  // The chosen movement while it has readings on this sheet; otherwise the one furthest from normal.
  const charted = chartRow(sheet, chosen) ? chosen : chartMovement(sheet)

  const pickPoint = (point: BodyPoint) => {
    const [pointSide, joint] = point.split('.') as [Side, BodyJoint]
    // A dot on the other side shows that side's cards.
    if (pointSide !== side && canSwitchSide) setSideChoice(pointSide)
    setPicked(joint)
    if (chartRow(sheet, charted)?.joint !== joint) setChosen(chartMovement(sheet, joint))
    // The cards are redrawn when the side changes, so find the card after that.
    requestAnimationFrame(() => {
      const card = cards.current.get(joint)
      card?.scrollIntoView({ block: 'nearest', behavior: smooth() })
      card?.focus({ preventScroll: true })
    })
  }
  const chart = (
    <div className="sp-progress-box" ref={chartBox}>
      <SimpleProgress sheet={sheet} movement={charted} onPick={setChosen} />
    </div>
  )
  const showOnChart = (movement: MovementId) => {
    setChosen(movement)
    chartBox.current?.scrollIntoView({ block: 'nearest', behavior: smooth() })
  }

  return (
    <BodyFigureContext.Provider value={figureOf(patient)}>
      <main className="sp">
        <header className="sp-head">
          <a className="pp-crumb" href={href({ screen: 'patients' })}>
            {text.app.backToPatients}
          </a>
          <div className="sp-name-row">
            <h1 className="sp-title">{patient.name}</h1>
            <a className="pp-edit" href={href({ screen: 'edit-patient', patientId: patient.id })}>
              {T.edit}
              <span className="visually-hidden"> {patient.name}</span>
            </a>
          </div>
          {latest && (
            <p className="sp-sum">
              {latestLine(latest)} {T.simpleBetter(summary.better, summary.compared)}
            </p>
          )}
          <div className="sp-acts">
            <a className="button primary sp-start" href={href({ screen: 'start-session', patientId: patient.id, repeat: false })}>
              {T.start}
            </a>
            {hasSessions && (
              <span className="sp-more">
                <a className="pp-link" href={href({ screen: 'report', patientId: patient.id })}>
                  {T.report}
                </a>
                <a className="pp-link" href={href({ screen: 'start-session', patientId: patient.id, repeat: true })}>
                  {T.repeat}
                </a>
              </span>
            )}
          </div>
        </header>

        {used.length > 0 && (
          <div className="sp-switches">
            <Segmented
              label={T.romType}
              name="rom-type"
              value={romType}
              onChange={setRomType}
              options={ROM_TYPES.map((t) => ({ value: t, label: text.romTypes[t].name, title: text.romTypes[t].long, disabled: !used.includes(t) }))}
            />
            {canSwitchSide && (
              <Segmented
                label={T.sideSwitch}
                name="sheet-side"
                value={side}
                onChange={setSideChoice}
                options={(['right', 'left'] as Side[]).map((s) => ({ value: s, label: T.sideTitle[s] }))}
              />
            )}
          </div>
        )}

        {used.length === 0 ? (
          <section className="pp-empty">
            <h2>{text.profile.noReadingsTitle}</h2>
            <p>{text.profile.noReadings}</p>
          </section>
        ) : (
          <div className="sp-main">
            <aside className="sp-body">
              <BodyMap view="upper" labels={false} status={bodyStatus(sheet)} selected={picked ? `${sheet.side}.${picked}` : null} onPick={pickPoint} />
              <p className="sp-body-note">{T.bodyFind}</p>
            </aside>
            <section className="sp-cards" aria-labelledby="sp-cards-title">
              <h2 id="sp-cards-title" className="visually-hidden">
                {T.cardsTitle}
              </h2>
              {sheet.groups.map((group) => (
                <SimpleJointCard
                  key={`${romType}-${side}-${group.joint}`}
                  group={group}
                  charted={charted}
                  onChart={showOnChart}
                  picked={picked === group.joint}
                  cardRef={(el) => (el ? cards.current.set(group.joint, el) : cards.current.delete(group.joint))}
                />
              ))}
            </section>
            {chart}
          </div>
        )}

        {used.length > 0 && sheet.visits.length > 0 && (
          <details className="pp-visits-all sp-all">
            <summary>{T.seeAllVisits}</summary>
            <div className="pp-sheet-box">
              <RecordSheet
                sheet={sheet}
                visits={sheet.visits}
                caption={T.sheetCaption(text.romTypes[romType].name, side)}
                selected={null}
                picked={charted}
                onPick={(row) => showOnChart(row.movement)}
                onPoint={() => {}}
                groupRef={() => {}}
              />
            </div>
          </details>
        )}
        {hasSessions && (
          <details className="pp-visits-all">
            <summary>
              {T.visitsTitle} ({sessions.length})
            </summary>
            <p className="pp-muted">{T.visitsHelp}</p>
            <SessionTable sessions={sessions} measurements={record.allMeasurements} />
          </details>
        )}
      </main>
    </BodyFigureContext.Provider>
  )
}
