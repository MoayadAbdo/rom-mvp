import { openInPage } from '../../app/navigation'
import type { Side } from '../../features/body/side'
import { MOVEMENTS } from '../../features/movements/catalog'
import type { Joint, JointId } from '../../features/movements/joints'
import type { MovementId } from '../../features/movements/types'
import { HAND_STEPS } from '../../features/handtest/handSteps'
import { series } from '../../features/records/history'
import type { Measurement, RomType } from '../../features/records/types'
import { formatShortDate, text } from '../../text'
import { formatRange } from './format'

const T = text.sessionStart

export interface PickGroup {
  joint: Joint
  movements: MovementId[]
}

interface Props {
  groups: PickGroup[]
  picked: MovementId[]
  open: Set<JointId>
  /** Groups just added from the body: shown in saffron, the colour of what is picked. */
  lit: Set<JointId>
  sides: Side[]
  sidesWord: string
  romType: RomType
  measurements: Measurement[]
  today: string
  onToggle: (movement: MovementId, on: boolean) => void
  onOpen: (joint: JointId) => void
  /** Where the hand test opens (its own screen). */
  handTestHref: string
}

/** "Wrist flexion" reads "Flexion" under the Wrist heading. */
function shortName(movement: MovementId, joint: Joint) {
  const name = MOVEMENTS[movement].name
  if (!name.startsWith(`${joint.name} `)) return name
  const rest = name.slice(joint.name.length + 1)
  return rest[0].toUpperCase() + rest.slice(1)
}

function LastTime({ movement, sides, romType, measurements }: { movement: MovementId; sides: Side[]; romType: RomType; measurements: Measurement[] }) {
  const last = sides.map((side) => ({ side, m: series(measurements, movement, romType, side).pop() ?? null }))
  if (last.every((l) => !l.m)) return <span className="muted">{T.never}</span>
  const newest = last.map((l) => l.m?.takenAt ?? '').sort().pop()!
  return (
    <>
      {last.map(({ side, m }) => (
        <span key={side} className="pick-last">
          {sides.length > 1 && <span className="muted">{text.sides[side]} </span>}
          <span className="num">{m ? formatRange(m.start, m.end) : '–'}</span>
        </span>
      ))}
      <span className="sub">{formatShortDate(newest)}</span>
    </>
  )
}

/** The visit's sheet: every joint's movements to tick, last time's reading, and today's empty box. */
export function MovementPicker({ groups, picked, open, lit, sides, sidesWord, romType, measurements, today, onToggle, onOpen, handTestHref }: Props) {
  return (
    <table className="pick-sheet">
      <thead>
        <tr>
          <th scope="col">{T.movementCol(sidesWord)}</th>
          <th scope="col">{T.lastCol}</th>
          <th scope="col" className="today">
            {T.todayCol}
            <small>{today}</small>
          </th>
        </tr>
      </thead>
      {groups.map(({ joint, movements }) => {
        const count = movements.filter((m) => picked.includes(m)).length
        const isOpen = open.has(joint.id)
        return (
          <tbody key={joint.id} id={`pick-${joint.id}`} className={lit.has(joint.id) ? 'lit' : undefined}>
            <tr className="group">
              <th colSpan={3} scope="colgroup">
                <button type="button" aria-expanded={isOpen} onClick={() => onOpen(joint.id)}>
                  <span className="group-name">{joint.name}</span>
                  <span className="group-count">{T.groupCount(movements.length, count)}</span>
                  {lit.has(joint.id) && <span className="group-tag">{T.justAdded}</span>}
                </button>
              </th>
            </tr>
            {isOpen &&
              movements.map((m) => {
                const on = picked.includes(m)
                return (
                  <tr key={m} className={on ? 'picked' : undefined}>
                    <th scope="row">
                      <label className="check">
                        <input type="checkbox" checked={on} onChange={(e) => onToggle(m, e.target.checked)} />
                        {shortName(m, joint)}
                      </label>
                    </th>
                    <td>
                      <LastTime movement={m} sides={sides} romType={romType} measurements={measurements} />
                    </td>
                    <td className="today">{on ? <span className="slot">{T.toMeasure}</span> : <span className="muted">{T.notPicked}</span>}</td>
                  </tr>
                )
              })}
          </tbody>
        )
      })}
      <tbody id="pick-hand" className={lit.has('hand') ? 'lit' : undefined}>
        <tr className="group">
          <th colSpan={3} scope="colgroup">
            <span className="group-name">{text.sessionStart.handTest(HAND_STEPS.length)}</span>
          </th>
        </tr>
        <tr>
          <td colSpan={3}>
            <div className="hand-entry">
              <span className="sub">{T.handTestHelp}</span>
              <a className="button small" href={handTestHref} onClick={(e) => openInPage(e, handTestHref)}>
                {T.handTestOpen}
              </a>
            </div>
          </td>
        </tr>
      </tbody>
    </table>
  )
}
