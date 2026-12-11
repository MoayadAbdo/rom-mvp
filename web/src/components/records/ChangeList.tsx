import type { Change } from '../../features/records/changes'
import { formatShortDate, text } from '../../text'
import { Flag } from './Flag'
import { formatRange, movementName } from './format'

const T = text.summary

const signed = (deg: number) => `${deg > 0 ? '+' : deg < 0 ? '−' : ''}${Math.abs(Math.round(deg))}°`

/** Each reading next to the one before it, as numbers: "52° to 57°  +5°  Limited". */
export function ChangeList({ changes, withSides }: { changes: Change[]; withSides: boolean }) {
  const dates = [...new Set(changes.map((c) => (c.before ? formatShortDate(c.before.takenAt) : null)).filter(Boolean))]
  const title = dates.length === 1 ? T.changedSince(dates[0]!) : T.changedTitle
  return (
    <section className="sheet change-list" aria-labelledby="change-title">
      <h2 id="change-title">{title}</h2>
      <table>
        <tbody>
          {changes.map((c) => {
            const name = withSides ? T.sideOf(movementName(c.movement), text.sides[c.side]) : movementName(c.movement)
            const now = formatRange(c.now.start, c.now.end)
            return (
              <tr key={`${c.movement}-${c.side}`}>
                <th scope="row">{name}</th>
                <td className="num">{c.before ? T.fromTo(formatRange(c.before.start, c.before.end), now) : now}</td>
                <td className="change-delta num">{c.delta !== null ? signed(c.delta) : <span className="muted">{T.first}</span>}</td>
                <td className="change-flag">
                  <Flag limited={c.now.limited} />
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </section>
  )
}
