import type { MovementId } from '../../features/movements/types'
import type { BodyJoint } from '../../features/records/bodyJoints'
import { barScale, cellOn, dayOf, latestCell, type Sheet, type SheetRow } from '../../features/records/patientSheet'
import { SHEET_COLUMNS, sheetWidth } from '../../features/records/sheetColumns'
import { formatDate } from '../../text'
import { formatRange } from './format'
import { dayLabel, shortName } from './names'
import { patientText as T } from './patientText'
import { Range, SheetBar, StatusBadge } from './SheetParts'

interface Props {
  sheet: Sheet
  /** Visit days shown as columns, oldest first; the last is the latest. */
  visits: string[]
  caption: string
  selected: BodyJoint | null
  picked: MovementId | null
  onPick: (row: SheetRow) => void
  /** The joint whose row the pointer or keyboard is on, to ring it on the body. */
  onPoint: (joint: BodyJoint | null) => void
  /** Each joint's rows, so the page can scroll to them and draw the band. */
  groupRef: (joint: BodyJoint, el: HTMLTableSectionElement | null) => void
}

const W = SHEET_COLUMNS

/** Movements down the side grouped by joint, the other side once, then this side's visits across. */
export function RecordSheet({ sheet, visits, caption, selected, picked, onPick, onPoint, groupRef }: Props) {
  const rows = sheet.groups.flatMap((g) => g.rows)
  const hasRef = rows.some((r) => r.reference)
  const refDays = new Set(rows.flatMap((r) => (r.reference ? [dayOf(r.reference.takenAt)] : [])))
  const refDay = refDays.size === 1 ? [...refDays][0] : null
  const span = 2 + (hasRef ? 1 : 0) + visits.length
  const minWidth = sheetWidth(visits.length, hasRef)

  return (
    <table className="pp-sheet" style={{ minWidth }}>
      <caption className="visually-hidden">{caption}</caption>
      <colgroup>
        <col style={{ width: W.movement }} />
        {hasRef && <col style={{ width: W.reference }} />}
        {visits.map((d, i) => (
          <col key={d} style={{ width: i === visits.length - 1 ? W.latest : W.visit }} />
        ))}
        <col style={{ width: W.status }} />
      </colgroup>
      <thead>
        <tr>
          <th rowSpan={2} scope="col" className="pp-hd">
            {T.movement}
          </th>
          {hasRef && (
            <th scope="col" className="pp-top">
              {T.otherSide(sheet.other)}
            </th>
          )}
          <th scope="colgroup" colSpan={visits.length} className="pp-top">
            {T.eachVisit(sheet.side)}
          </th>
          <th rowSpan={2} scope="col" className="pp-hd">
            {T.status}
          </th>
        </tr>
        <tr>
          {hasRef && (
            <th scope="col" className="pp-sub">
              {refDay ? dayLabel(refDay) : T.latestOf}
            </th>
          )}
          {visits.map((d, i) => (
            <th key={d} scope="col" className={`pp-sub ${i === visits.length - 1 ? 'pp-latest' : ''}`}>
              {dayLabel(d)}
            </th>
          ))}
        </tr>
      </thead>
      {sheet.groups.map((group) => (
        <tbody key={group.joint} ref={(el) => groupRef(group.joint, el)} className={group.joint === selected ? 'pp-on' : ''}>
          <tr className="pp-g">
            <th colSpan={span} scope="rowgroup">
              {T.joint[group.joint]}
            </th>
          </tr>
          {group.rows.map((row) => (
            <Row
              key={row.movement}
              row={row}
              visits={visits}
              hasRef={hasRef}
              showRefDate={!refDay}
              picked={row.movement === picked}
              onPick={() => onPick(row)}
              onPoint={onPoint}
            />
          ))}
        </tbody>
      ))}
    </table>
  )
}

interface RowProps {
  row: SheetRow
  visits: string[]
  hasRef: boolean
  showRefDate: boolean
  picked: boolean
  onPick: () => void
  onPoint: (joint: BodyJoint | null) => void
}

function Row({ row, visits, hasRef, showRefDate, picked, onPick, onPoint }: RowProps) {
  const latestDay = visits[visits.length - 1]
  const cells = visits.map((d) => cellOn(row, d))
  const newest = latestCell(row)
  const scale = barScale(row)
  const olderOnly = newest !== null && cells.every((c) => c === null)
  return (
    <tr className={picked ? 'pp-pick' : ''} data-movement={row.movement} onClick={onPick} onMouseEnter={() => onPoint(row.joint)} onMouseLeave={() => onPoint(null)}>
      <th scope="row" className="pp-mv">
        <button type="button" aria-pressed={picked} onFocus={() => onPoint(row.joint)} onBlur={() => onPoint(null)}>
          <span className="visually-hidden">{T.joint[row.joint]}: </span>
          {shortName(row.movement, row.joint)}
        </button>
        {picked && <span className="pp-inchart">{T.inChart}</span>}
        <small>{row.normal ? T.normal(row.normal.start, row.normal.end) : T.noNormal}</small>
      </th>
      {hasRef && (
        <td className="pp-refcell">
          {row.reference ? (
            <>
              <div className="pp-v">
                <Range reading={row.reference} />
              </div>
              <SheetBar reading={row.reference} normal={row.normal} scale={scale} />
              {showRefDate && <small className="pp-when">{dayLabel(dayOf(row.reference.takenAt))}</small>}
            </>
          ) : (
            <span className="pp-none">{T.notTested}</span>
          )}
        </td>
      )}
      {olderOnly ? (
        <td colSpan={visits.length} className="pp-older">
          {T.olderOnly(formatRange(newest.reading.start, newest.reading.end), formatDate(newest.reading.takenAt))}
        </td>
      ) : (
        cells.map((cell, i) => {
          const latest = visits[i] === latestDay
          return (
            <td key={visits[i]} className={latest ? 'pp-latest' : ''}>
              {cell ? (
                <>
                  <div className="pp-v">
                    <Range reading={cell.reading} />
                    {latest && cell.change !== null && (
                      <span className="pp-ch num" title={T.changeLong(cell.change)}>
                        <span aria-hidden="true">{T.change(cell.change)}</span>
                        <span className="visually-hidden">, {T.changeLong(cell.change)}</span>
                      </span>
                    )}
                  </div>
                  <SheetBar reading={cell.reading} normal={row.normal} scale={scale} strong={latest} />
                </>
              ) : (
                <span className="pp-none">
                  <span aria-hidden="true">–</span>
                  <span className="visually-hidden">{T.notThisVisit}</span>
                </span>
              )}
            </td>
          )
        })
      )}
      <td className="pp-status">{newest && <StatusBadge status={row.status} />}</td>
    </tr>
  )
}
