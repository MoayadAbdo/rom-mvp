import type { Side } from '../../features/body/side'
import type { MovementId } from '../../features/movements/types'
import { changeSince, type SideHistory } from '../../features/records/history'
import { checkLimit, sideGap } from '../../features/records/limitation'
import type { AffectedSide, Measurement, NormalRange } from '../../features/records/types'
import { formatShortDate, text } from '../../text'
import { Flag } from './Flag'
import { formatRange, movementName } from './format'
import { RangeBar } from './RangeBar'

export interface FormRow {
  movement: MovementId
  left: SideHistory | null
  right: SideHistory | null
}

interface Props {
  rows: FormRow[]
  affected: AffectedSide
  /** Shown with a tick box per side, so the therapist can change the flag. */
  onFlag?: (measurement: Measurement, limited: boolean) => void
  caption?: string
}

const T = text.form

/** The sides with a reading at this visit, left first (as the paper form); both when none has one. */
function sidesShown(rows: FormRow[]): Side[] {
  const sides = (['left', 'right'] as Side[]).filter((s) => rows.some((r) => r[s]))
  return sides.length ? sides : ['left', 'right']
}

function normalOf(row: FormRow): NormalRange | null {
  return row.left?.latest.normal ?? row.right?.latest.normal ?? null
}

function SideCell({ row, side, onFlag }: { row: FormRow; side: Side; onFlag?: Props['onFlag'] }) {
  const history = row[side]
  const scale = Math.max(normalOf(row)?.end ?? 0, row.left?.latest.end ?? 0, row.right?.latest.end ?? 0, 10) * 1.04
  const label = <span className="rf-side-label">{text.sides[side]}</span>
  if (!history) {
    return (
      <td className={`rf-side rf-${side}`}>
        {label}
        <span className="rf-value muted">{T.notMeasured}</span>
      </td>
    )
  }
  const m = history.latest
  const change = changeSince(history)
  const check = checkLimit(m, m.normal)
  const why =
    check.endShort !== null && check.endShort > 0 && m.limited
      ? T.short(Math.round(check.endShort))
      : check.startShort !== null && check.startShort > 10 && m.limited
        ? T.startShort(Math.round(check.startShort))
        : null
  return (
    <td className={`rf-side rf-${side}`}>
      {label}
      <span className="rf-value">
        <span className="rf-degrees">{formatRange(m.start, m.end)}</span> <Flag limited={m.limited} />
      </span>
      <span className="rf-note">
        {onFlag ? (
          <>
            {why && <span className="rf-why">{why}</span>}
            <label className="rf-mark" title={T.markLimitedHelp}>
              <input type="checkbox" checked={m.limited === true} onChange={(e) => onFlag(m, e.target.checked)} />
              {T.markLimited}
              {m.limitSetBy === 'therapist' && <span className="muted"> ({T.setByYou})</span>}
            </label>
          </>
        ) : (
          <>
            {m.start === null && `${T.startSkipped} `}
            {change === null || !history.previous ? T.first : T.change(Math.round(change), formatShortDate(history.previous.takenAt))}
          </>
        )}
      </span>
      <RangeBar start={m.start} end={m.end} normal={m.normal} scale={scale} limited={m.limited} mirrored={side === 'left'} />
    </td>
  )
}

/**
 * Readings laid out like the paper recording form: left side, movement, right side.
 * Each side's bar shows the measured range over the normal range.
 */
export function ReadingForm({ rows, affected, onFlag, caption }: Props) {
  const affectedLabel = (side: Side) =>
    affected === side || affected === 'both' ? <span className="rf-affected"> {T.affected}</span> : null
  // A side not measured at this visit gets no column; one side measured reads movement | side.
  const shown = sidesShown(rows)
  return (
    <table className={shown.length === 1 ? 'rf one-side' : 'rf'}>
      {caption && <caption className="visually-hidden">{caption}</caption>}
      <thead>
        <tr>
          {shown.includes('left') && (
            <th scope="col" className="rf-left">
              {text.sides.left}
              {affectedLabel('left')}
            </th>
          )}
          <th scope="col" className="rf-move">
            {T.movement}
          </th>
          {shown.includes('right') && (
            <th scope="col" className="rf-right">
              {text.sides.right}
              {affectedLabel('right')}
            </th>
          )}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => {
          const normal = normalOf(row)
          const gap = sideGap(row.left?.latest ?? null, row.right?.latest ?? null)
          return (
            <tr key={row.movement}>
              {shown.includes('left') && <SideCell row={row} side="left" onFlag={onFlag} />}
              <th scope="row" className="rf-move">
                <span className="rf-name">{movementName(row.movement)}</span>
                <span className="rf-normal">{normal ? T.normal(normal.start, normal.end) : T.noNormal}</span>
                {gap?.notable && (
                  <span className="rf-gap">{T.sideGap(text.sides[gap.gap > 0 ? 'right' : 'left'].toLowerCase(), Math.round(Math.abs(gap.gap)))}</span>
                )}
              </th>
              {shown.includes('right') && <SideCell row={row} side="right" onFlag={onFlag} />}
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}
