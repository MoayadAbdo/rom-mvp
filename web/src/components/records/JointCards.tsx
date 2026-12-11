import type { BodyJoint } from '../../features/records/bodyJoints'
import { cellOn, groupCount, groupVisits, latestCell, barScale, type Sheet, type SheetGroup, type SheetRow } from '../../features/records/patientSheet'
import { formatDate } from '../../text'
import { BodyMap } from './BodyMap'
import { formatRange } from './format'
import { dayLabel, shortName } from './names'
import { patientText as T } from './patientText'
import { CountBadge, Range, SheetBar, StatusBadge } from './SheetParts'
import '../../screens/patient.css'

/** Visits shown on a card; the joint's own page has them all. */
const CARD_VISITS = 4

interface Props {
  sheet: Sheet
  /** Where tapping a joint's card goes. */
  hrefFor: (joint: BodyJoint) => string
}

/** The phone's sheet: one card per joint with a small body mark and its recent visits as numbers. */
export function JointCards({ sheet, hrefFor }: Props) {
  return (
    <div className="pp-cards">
      {sheet.groups.map((group) => (
        <JointCard key={group.joint} sheet={sheet} group={group} href={hrefFor(group.joint)} />
      ))}
    </div>
  )
}

export function Chevron() {
  return (
    <svg className="pp-chev" width="8" height="13" viewBox="0 0 8 13" aria-hidden="true">
      <path d="M1.5 1.5l5 5-5 5" />
    </svg>
  )
}

/** The joint's small body mark: the figure with this joint lit. */
export function JointMark({ sheet, group }: { sheet: Sheet; group: SheetGroup }) {
  const { limited } = groupCount(group.rows)
  const point = `${sheet.side}.${group.joint}` as const
  return <BodyMap size="small" labels={false} view="upper" status={{ [point]: limited > 0 ? 'limited' : 'normal' }} selected={point} />
}

function JointCard({ sheet, group, href }: { sheet: Sheet; group: SheetGroup; href: string }) {
  const days = groupVisits(group).slice(-CARD_VISITS)
  const count = groupCount(group.rows)
  const single = group.rows.length === 1
  return (
    <section className="pp-card">
      <div className="pp-card-h">
        <JointMark sheet={sheet} group={group} />
        <h3>
          <a className="pp-card-link" href={href}>
            {T.joint[group.joint]}
            <span className="visually-hidden">, {T.side[sheet.side]}</span>
          </a>
        </h3>
        {count.measured > 0 && <CountBadge limited={count.limited > 0}>{T.limitedCount(count.limited, count.measured)}</CountBadge>}
        <Chevron />
      </div>
      <div className="pp-dates" aria-hidden="true" style={{ gridTemplateColumns: `repeat(${CARD_VISITS}, minmax(0, 1fr))` }}>
        {days.map((d, i) => (
          <span key={d} className={i === days.length - 1 ? 'last' : ''}>
            {dayLabel(d)}
          </span>
        ))}
      </div>
      {group.rows.map((row) => (
        <CardRow key={row.movement} sheet={sheet} row={row} days={days} badge={!single} />
      ))}
    </section>
  )
}

function CardRow({ sheet, row, days, badge }: { sheet: Sheet; row: SheetRow; days: string[]; badge: boolean }) {
  const newest = latestCell(row)
  const cells = days.map((d) => cellOn(row, d))
  const scale = barScale(row)
  const normal = row.normal ? T.normal(row.normal.start, row.normal.end) : T.noNormal
  const other = row.reference ? T.refOther(sheet.other, formatRange(row.reference.start, row.reference.end)) : null
  return (
    <div className="pp-mr">
      <div className="pp-mr-1">
        <b>{shortName(row.movement, row.joint)}</b>
        {badge && newest && <StatusBadge status={row.status} />}
      </div>
      {!newest ? (
        <p className="pp-none">{T.notTested}</p>
      ) : cells.every((c) => c === null) ? (
        <p className="pp-older">{T.olderOnly(formatRange(newest.reading.start, newest.reading.end), formatDate(newest.reading.takenAt))}</p>
      ) : (
        <div className="pp-nums" style={{ gridTemplateColumns: `repeat(${CARD_VISITS}, minmax(0, 1fr))` }}>
          {days.map((d, i) => {
            const cell = cells[i]
            const last = i === days.length - 1
            return (
              <span key={d} className={last ? 'last' : ''}>
                <span className="visually-hidden">{dayLabel(d)}: </span>
                {cell ? (
                  <>
                    <Range reading={cell.reading} />
                    <SheetBar reading={cell.reading} normal={row.normal} scale={scale} strong={last} />
                  </>
                ) : (
                  <span className="pp-none">
                    <span aria-hidden="true">–</span>
                    <span className="visually-hidden">{T.notThisVisit}</span>
                  </span>
                )}
              </span>
            )
          })}
        </div>
      )}
      <p className="pp-refline">{T.ref(normal, other)}</p>
    </div>
  )
}
