import type { MovementId } from '../../features/movements/types'
import { groupCount, type SheetGroup } from '../../features/records/patientSheet'
import { simpleRows, type SimpleRow } from '../../features/records/simpleView'
import { shortName } from './names'
import { patientText as T } from './patientText'
import { CountBadge, Range, StatusBadge } from './SheetParts'

interface Props {
  group: SheetGroup
  /** The movement on the page's chart. */
  charted: MovementId | null
  onChart: (movement: MovementId) => void
  /** Picked on the body: the card is ringed. */
  picked: boolean
  cardRef: (el: HTMLElement | null) => void
}

/** One joint on the simple page: each movement's newest number, normal, change and word; a tap puts it on the chart. */
export function SimpleJointCard({ group, charted, onChart, picked, cardRef }: Props) {
  const rows = simpleRows(group)
  const count = groupCount(group.rows)
  const titleId = `sp-title-${group.joint}`
  return (
    <section className={`sp-card ${picked ? 'is-picked' : ''}`} ref={cardRef} tabIndex={-1} aria-labelledby={titleId}>
      <header className="sp-card-h">
        <h2 id={titleId}>{T.joint[group.joint]}</h2>
        {/* One movement already carries its word on its row. */}
        {rows.length > 1 && count.measured > 0 && <CountBadge limited={count.limited > 0}>{T.limitedCount(count.limited, count.measured)}</CountBadge>}
      </header>
      <ul className="sp-rows">
        {rows.map((row) => (
          <li key={row.movement}>
            <SimpleRowView row={row} charted={row.movement === charted} onChart={() => onChart(row.movement)} />
          </li>
        ))}
      </ul>
    </section>
  )
}

function SimpleRowView({ row, charted, onChart }: { row: SimpleRow; charted: boolean; onChart: () => void }) {
  const name = shortName(row.movement, row.joint)
  const normal = row.normal ? T.normal(row.normal.start, row.normal.end) : T.noNormal
  if (!row.latest) {
    return (
      <div className="sp-row is-empty">
        <span className="sp-name">{name}</span>
        <span className="sp-none">{T.notMeasuredYet}</span>
        <span className="sp-normal">{normal}</span>
      </div>
    )
  }
  return (
    <button type="button" className="sp-row" aria-pressed={charted} aria-controls="sp-progress" onClick={onChart}>
      <span className="sp-name">
        {name}
        <span className="visually-hidden">. {T.openChart(name)}</span>
      </span>
      <span className="sp-word">
        <StatusBadge status={row.status} />
      </span>
      <span className="sp-value">
        <Range reading={row.latest} />
      </span>
      <span className="sp-change">{row.change === null ? T.firstVisit : T.sinceLast(row.change)}</span>
      <span className="sp-normal">{normal}</span>
    </button>
  )
}
