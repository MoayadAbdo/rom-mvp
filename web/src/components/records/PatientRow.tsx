import { useEffect, useRef } from 'react'
import { go } from '../../app/navigation'
import { rowClickOpens } from '../../features/navigation/rowClick'
import { href } from '../../features/navigation/route'
import { figureOf } from '../../features/records/bodyArt'
import type { BodyStatus } from '../../features/records/bodyStatus'
import type { LatestSummary } from '../../features/records/latestSummary'
import type { Patient } from '../../features/records/types'
import { daysAgo, formatDate, text } from '../../text'
import { BodyMap } from './BodyMap'
import { WordBadge } from './Flag'
import { RowMenu } from './RowMenu'
import { latestCount, latestScope } from './summaryLine'

const T = text.patients

export interface PatientRowData {
  patient: Patient
  /** The same summary the patient page shows (features/records/latestSummary). */
  summary: LatestSummary | null
  marks: BodyStatus
  sessions: number
  readings: number
}

function LatestStatus({ summary }: { summary: LatestSummary | null }) {
  if (!summary) return <WordBadge tone="none">{T.noReadings}</WordBadge>
  return (
    <>
      <WordBadge tone={summary.limited ? 'limit' : 'ok'}>{latestCount(summary)}</WordBadge>
      <span className="sub">{latestScope(summary)}</span>
    </>
  )
}

/**
 * One patient: a small body mark, who, why, side, last visit and the summary. The name is the link;
 * a click anywhere else on the row opens the patient too. Remove sits in the More menu.
 */
export function PatientRow({ row, onRemove, focusMenu }: { row: PatientRowData; onRemove: () => void; focusMenu: boolean }) {
  const { patient: p } = row
  const menu = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (focusMenu) menu.current?.focus()
  }, [focusMenu])
  return (
    <tr
      className="pl-row"
      onClick={(e) => {
        if (rowClickOpens(e.target as Element, window.getSelection()?.toString() ?? '', e)) go({ screen: 'patient', patientId: p.id })
      }}
    >
      <td className="pl-mark">
        <BodyMap status={row.marks} size="small" labels={false} view="upper" figure={figureOf(p)} />
      </td>
      <th scope="row" className="pl-name">
        <a className="patient-name pl-link" href={href({ screen: 'patient', patientId: p.id })}>
          {p.name}
        </a>
        {p.fileNumber && <span className="sub">{T.file(p.fileNumber)}</span>}
      </th>
      <td className="pl-reason" data-label={T.reason}>
        {p.notes ? <span className="clamp">{p.notes}</span> : <span className="muted">{T.none}</span>}
      </td>
      <td data-label={T.side}>{text.sides[p.affectedSide]}</td>
      <td data-label={T.lastSession}>
        {p.lastSessionAt ? (
          <>
            {formatDate(p.lastSessionAt)}
            <span className="sub">{daysAgo(p.lastSessionAt)}</span>
          </>
        ) : (
          <span className="muted">{T.none}</span>
        )}
      </td>
      <td data-label={T.latest} className="pl-latest">
        <LatestStatus summary={row.summary} />
      </td>
      <td className="pl-actions">
        <RowMenu ref={menu} label={T.more(p.name)} items={[{ label: T.removeItem, onSelect: onRemove }]} />
      </td>
    </tr>
  )
}
