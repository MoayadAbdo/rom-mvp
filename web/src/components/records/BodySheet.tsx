import { useRef, useState } from 'react'
import type { MovementId } from '../../features/movements/types'
import type { BodyJoint, BodyPoint } from '../../features/records/bodyJoints'
import {
  bodyStatus,
  dayOf,
  keyReference,
  keyRow,
  latestCell,
  startingRow,
  unmeasuredJoints,
  type Sheet,
  type SheetRow,
} from '../../features/records/patientSheet'
import { visitsThatFit } from '../../features/records/sheetColumns'
import type { Measurement } from '../../features/records/types'
import { useWidth } from '../../hooks/useWidth'
import { BodyMap } from './BodyMap'
import { LinkBand } from './LinkBand'
import { fullName, noteName } from './names'
import { patientText as T } from './patientText'
import { ProgressChart } from './ProgressChart'
import { RecordSheet } from './RecordSheet'
import '../../screens/patient.css'

/** Visits shown as columns until the therapist asks for all of them. */
const RECENT_VISITS = 4

interface Props {
  sheet: Sheet
  caption: string
  /** Visit days of the other side, to say whether it was measured once. */
  otherVisits: number
  /** A joint to open first, e.g. from the address. */
  startJoint?: BodyJoint | null
}

const jointOfPoint = (p: BodyPoint) => p.split('.')[1] as BodyJoint

/** "Flexion 52°", or "Flexion–extension 8–131°" when the start counts too. */
function readingNote(row: SheetRow, reading: Measurement) {
  const end = Math.round(reading.end ?? 0)
  const start = reading.start === null ? 0 : Math.round(reading.start)
  return `${noteName(row.movement, row.joint)} ${start === 0 ? '' : `${start}–`}${end}°`
}

/** Each joint's key reading under its label: the movement furthest from normal. */
function bodyNotes(sheet: Sheet): Partial<Record<BodyPoint, string>> {
  const notes: Partial<Record<BodyPoint, string>> = {}
  for (const { joint, rows } of sheet.groups) {
    const own = keyRow(rows.filter((r) => r.history.length > 0))
    const ownCell = own && latestCell(own)
    if (own && ownCell) notes[`${sheet.side}.${joint}`] = readingNote(own, ownCell.reading)
    const theirs = keyReference(rows)
    if (theirs?.reference) notes[`${sheet.other}.${joint}`] = readingNote(theirs, theirs.reference)
  }
  return notes
}

const smooth = (): ScrollBehavior =>
  typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'

/**
 * The body and the record sheet side by side, linked: tapping a joint opens its rows on the sheet
 * with a saffron band, pointing at a row rings its joint, and the picked row is charted below.
 */
export function BodySheet({ sheet, caption, otherVisits, startJoint = null }: Props) {
  const rows = sheet.groups.flatMap((g) => g.rows)
  const first = (startJoint && keyRow(sheet.groups.find((g) => g.joint === startJoint)?.rows ?? [])) || startingRow(sheet)
  const [selected, setSelected] = useState<BodyPoint | null>(first ? `${sheet.side}.${first.joint}` : null)
  const [picked, setPicked] = useState<MovementId | null>(first?.movement ?? null)
  const [pointed, setPointed] = useState<BodyJoint | null>(null)
  const [allVisits, setAllVisits] = useState(false)
  const main = useRef<HTMLDivElement>(null)
  const { ref: sheetBox, width: sheetRoom } = useWidth<HTMLDivElement>(646)
  const groups = useRef(new Map<BodyJoint, HTMLTableSectionElement>())

  const joint = selected ? jointOfPoint(selected) : null
  const row = rows.find((r) => r.movement === picked) ?? null
  // As many recent visits as fit beside the body; the latest and the status always show.
  const recent = visitsThatFit(sheetRoom - 2, rows.some((r) => r.reference), RECENT_VISITS)
  const visits = allVisits ? sheet.visits : sheet.visits.slice(-recent)
  const unmeasured = unmeasuredJoints(sheet)

  const pickPoint = (point: BodyPoint) => {
    const j = jointOfPoint(point)
    setSelected(point)
    const group = sheet.groups.find((g) => g.joint === j)
    if (group && !group.rows.some((r) => r.movement === picked)) setPicked(keyRow(group.rows.filter((r) => r.history.length > 0))?.movement ?? null)
    requestAnimationFrame(() => groups.current.get(j)?.scrollIntoView({ block: 'nearest', behavior: smooth() }))
  }
  const pickRow = (r: SheetRow) => {
    setPicked(r.movement)
    setSelected(`${sheet.side}.${r.joint}`)
  }

  const points = row ? row.history.map((c) => ({ day: dayOf(c.reading.takenAt), end: c.reading.end ?? 0 })) : []
  const reference = row?.reference?.end != null ? { side: sheet.other, end: row.reference.end } : null

  return (
    <div className={`pp-main ${sheet.side === 'left' ? 'body-first' : ''}`} ref={main}>
      <LinkBand
        container={main}
        from={() => (joint ? (main.current?.querySelector(`[data-point="${sheet.side}.${joint}"]`) ?? null) : null)}
        to={() => (joint ? (groups.current.get(joint) ?? null) : null)}
        edge={() => sheetBox.current}
      />
      <div className="pp-sheet-col">
        <div className="pp-sheet-box" ref={sheetBox}>
          <RecordSheet
            sheet={sheet}
            visits={visits}
            caption={caption}
            selected={joint}
            picked={picked}
            onPick={pickRow}
            onPoint={setPointed}
            groupRef={(j, el) => (el ? groups.current.set(j, el) : groups.current.delete(j))}
          />
        </div>
        <div className="pp-sheet-foot">
          {sheet.visits.length > recent && (
            <button type="button" className="pp-btn quiet" aria-expanded={allVisits} onClick={() => setAllVisits((v) => !v)}>
              {allVisits ? T.showFewer(recent) : T.showAll(sheet.visits.length)}
            </button>
          )}
          <p className="pp-foot">
            {T.sheetFoot} {rows.some((r) => r.reference) && T.sheetFootOther(sheet.other, otherVisits === 1)}
          </p>
        </div>
      </div>
      <div className="pp-body-col">
        {unmeasured.length > 0 && <p className="pp-body-note">{T.notMeasured(unmeasured)}</p>}
        <BodyMap view="upper" status={bodyStatus(sheet)} notes={bodyNotes(sheet)} selected={selected} ringed={pointed ? `${sheet.side}.${pointed}` : null} onPick={pickPoint} />
        <p className="pp-body-note">{T.bodyHint}</p>
        {row && (
          <div className="pp-chartbox">
            <ProgressChart title={T.chartTitle(fullName(row.movement), T.side[sheet.side])} points={points} normal={row.normal} reference={reference} />
          </div>
        )}
      </div>
    </div>
  )
}
