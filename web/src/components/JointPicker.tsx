import { available, JOINTS, type Joint, type JointId } from '../features/movements/joints'
import { MoveGuide } from './MoveGuide'

interface Props {
  onPick: (joint: Joint) => void
  /** Marks the chosen joint (session setup); without it each button opens its joint. */
  selected?: JointId
  soonLabel: string
}

/** One button per joint; joints not built yet are shown as coming soon. */
export function JointPicker({ onPick, selected, soonLabel }: Props) {
  return (
    <ul className="joints">
      {JOINTS.map((joint) => {
        const ready = available(joint, location.search)
        return (
          <li key={joint.id}>
            <button
              type="button"
              className="joint"
              disabled={!ready}
              aria-pressed={selected === undefined ? undefined : selected === joint.id}
              onClick={() => onPick(joint)}
            >
              <span className="joint-figure" aria-hidden="true">
                {joint.figure && <MoveGuide figure={joint.figure} />}
              </span>
              <span className="joint-text">
                <span className="joint-name">
                  {joint.name}
                  {!ready && <span className="soon">{soonLabel}</span>}
                </span>
                <span className="joint-covers">{joint.covers}</span>
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}
