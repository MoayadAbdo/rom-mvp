import { useState } from 'react'
import type { MovementId } from '../../features/movements/types'
import { barScale, dayOf, groupCount, keyRow, type Sheet, type SheetGroup } from '../../features/records/patientSheet'
import { JointMark } from './JointCards'
import { formatRange } from './format'
import { dayLabel, fullName, shortName, tabName } from './names'
import { patientText as T } from './patientText'
import { ProgressChart } from './ProgressChart'
import { Segmented } from './Segmented'
import { Range, SheetBar, StatusBadge } from './SheetParts'
import '../../screens/patient.css'

interface Props {
  sheet: Sheet
  group: SheetGroup
  /** Back to the patient's cards. */
  backHref: string
  backLabel: string
}

/** One joint opened on the phone: pick a movement, see its chart and every visit. */
export function JointDetail({ sheet, group, backHref, backLabel }: Props) {
  const measured = group.rows.filter((r) => r.history.length > 0)
  const [picked, setPicked] = useState<MovementId | null>(keyRow(measured)?.movement ?? group.rows[0]?.movement ?? null)
  const row = group.rows.find((r) => r.movement === picked) ?? group.rows[0]
  const count = groupCount(group.rows)
  const joint = T.joint[group.joint]
  const scale = barScale(row)
  const points = row.history.map((c) => ({ day: dayOf(c.reading.takenAt), end: c.reading.end ?? 0 }))
  const reference = row.reference?.end != null ? { side: sheet.other, end: row.reference.end } : null
  const last = row.history.length - 1

  return (
    <div className="pp-detail">
      <a className="pp-back" href={backHref}>
        <svg width="9" height="14" viewBox="0 0 9 14" aria-hidden="true">
          <path d="M7.5 1.5L2 7l5.5 5.5" />
        </svg>
        {backLabel}
      </a>
      <div className="pp-detail-h">
        <JointMark sheet={sheet} group={group} />
        <div>
          <h1 className="pp-title small">{T.chartTitle(joint, T.side[sheet.side])}</h1>
          <p className="pp-muted">{T.movementsLimited(count.limited, count.measured)}</p>
        </div>
      </div>
      {group.rows.length > 1 && (
        <Segmented
          label={T.pickMovement}
          name="joint-movement"
          value={row.movement}
          onChange={setPicked}
          options={group.rows.map((r) => {
            const [tab, full] = [tabName(r.movement, r.joint), shortName(r.movement, r.joint)]
            return { value: r.movement, label: tab, title: tab === full ? undefined : full }
          })}
        />
      )}
      <div className="pp-chartbox">
        <ProgressChart compact title={T.chartTitle(fullName(row.movement), T.side[sheet.side])} points={points} normal={row.normal} reference={reference} />
      </div>
      {row.history.length > 0 && (
        <table className="pp-visits">
          <caption className="visually-hidden">{T.chartTitle(fullName(row.movement), T.side[sheet.side])}</caption>
          <thead className="visually-hidden">
            <tr>
              <th scope="col">{T.date}</th>
              <th scope="col">{T.range}</th>
              <th scope="col">{T.changeWord}</th>
              <th scope="col">{T.status}</th>
            </tr>
          </thead>
          <tbody>
            {row.history.map((cell, i) => (
              <tr key={cell.reading.id} className={i === last ? 'pp-latest' : ''}>
                <th scope="row">{dayLabel(dayOf(cell.reading.takenAt))}</th>
                <td>
                  <Range reading={cell.reading} />
                  <SheetBar reading={cell.reading} normal={row.normal} scale={scale} strong={i === last} />
                </td>
                <td className="pp-ch num">{cell.change !== null && T.change(cell.change)}</td>
                <td>{i === last && <StatusBadge status={row.status} />}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="pp-refline">
        {row.reference && `${T.refLong(sheet.other, joint, formatRange(row.reference.start, row.reference.end), dayLabel(dayOf(row.reference.takenAt)))} `}
        {row.normal ? `${T.normal(row.normal.start, row.normal.end)}.` : T.noNormal}
      </p>
    </div>
  )
}
