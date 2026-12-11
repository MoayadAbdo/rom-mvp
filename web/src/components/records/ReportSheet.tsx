import { cellOn, latestCell, barScale, type Sheet } from '../../features/records/patientSheet'
import { formatShortDate, text } from '../../text'
import { Flag } from './Flag'
import { formatRange, movementName } from './format'
import { RangeBar } from './RangeBar'

const T = text.report
/** Visits that fit across an A4 page beside the movement, the other side and the status. */
const MAX_VISITS = 5

const day = (d: string) => formatShortDate(`${d}T12:00:00`)
const signed = (deg: number) => `${deg > 0 ? '+' : deg < 0 ? '−' : '±'}${Math.abs(deg)}°`

/**
 * The record sheet for print: movements down the side, one side's visits across (newest last, in
 * bold), the other side's latest reading to compare, and the status in words.
 */
export function ReportSheet({ sheet, caption }: { sheet: Sheet; caption: string }) {
  const visits = sheet.visits.slice(-MAX_VISITS)
  const hidden = sheet.visits.length - visits.length
  const hasReference = sheet.groups.some((g) => g.rows.some((r) => r.reference))
  const columns = 2 + visits.length + (hasReference ? 1 : 0)
  return (
    <>
      <table className="report-sheet">
        <caption className="visually-hidden">{caption}</caption>
        <thead>
          <tr className="report-sheet-top">
            <th rowSpan={2} scope="col">
              {T.movement}
            </th>
            {hasReference && (
              <th rowSpan={2} scope="col" className="ref">
                {T.sideLatest(text.sides[sheet.other])}
              </th>
            )}
            <th colSpan={visits.length} scope="colgroup" className="each">
              {T.sideEach(text.sides[sheet.side])}
            </th>
            <th rowSpan={2} scope="col">
              {T.status}
            </th>
          </tr>
          <tr>
            {visits.map((d, i) => (
              <th key={d} scope="col" className={i === visits.length - 1 ? 'latest' : undefined}>
                {day(d)}
              </th>
            ))}
          </tr>
        </thead>
        {sheet.groups.map((g) => (
          <tbody key={g.joint}>
            <tr className="group">
              <th colSpan={columns} scope="colgroup">
                {T.joints[g.joint]}
              </th>
            </tr>
            {g.rows.map((row) => {
              const scale = barScale(row)
              const latest = latestCell(row)
              return (
                <tr key={row.movement}>
                  <th scope="row">
                    {movementName(row.movement)}
                    <small>{row.normal ? text.form.normal(row.normal.start, row.normal.end) : text.form.noNormal}</small>
                  </th>
                  {hasReference && (
                    <td className="ref">
                      {row.reference ? (
                        <>
                          <span className="num">{formatRange(row.reference.start, row.reference.end)}</span>
                          <RangeBar start={row.reference.start} end={row.reference.end} normal={row.normal} scale={scale} limited={row.reference.limited} mirrored={false} past />
                        </>
                      ) : (
                        <span className="muted">{T.notTested}</span>
                      )}
                    </td>
                  )}
                  {visits.map((d, i) => {
                    const cell = cellOn(row, d)
                    const isLatest = i === visits.length - 1
                    if (!cell) return <td key={d} className={isLatest ? 'latest' : undefined}><span className="muted">–</span></td>
                    const r = cell.reading
                    return (
                      <td key={d} className={isLatest ? 'latest' : undefined}>
                        <span className="num">{formatRange(r.start, r.end)}</span>
                        {isLatest && cell === latest && cell.change !== null && <span className="report-change num"> {signed(cell.change)}</span>}
                        <RangeBar start={r.start} end={r.end} normal={row.normal} scale={scale} limited={r.limited} mirrored={false} past={!isLatest} />
                      </td>
                    )
                  })}
                  <td>
                    <Flag limited={row.status === 'unknown' ? null : row.status === 'limited'} />
                  </td>
                </tr>
              )
            })}
          </tbody>
        ))}
      </table>
      {hidden > 0 && <p className="small-print muted">{T.earlier(hidden)}</p>}
    </>
  )
}
