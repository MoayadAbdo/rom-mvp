import { useState } from 'react'
import type { Figure, Pose } from '../features/movements/types'
import { MoveGuide } from './MoveGuide'

interface Props {
  figure: Figure
  pose: Pose
  normalEnd?: number
  stepKey: string
}

/** Small demo over the camera: plays the movement once and holds the pose. Tap to replay. */
export function DemoInset({ figure, pose, normalEnd, stepKey }: Props) {
  const [replays, setReplays] = useState(0)
  const [hidden, setHidden] = useState(false)

  if (hidden) {
    return (
      <button className="demo-show" onClick={() => setHidden(false)}>
        Show demo
      </button>
    )
  }
  return (
    <div className="demo">
      <button className="demo-play" onClick={() => setReplays((n) => n + 1)} aria-label="Replay the demo">
        <MoveGuide key={`${stepKey}-${replays}`} figure={figure} pose={pose} normalEnd={normalEnd} />
      </button>
      <button className="demo-hide" onClick={() => setHidden(true)}>
        Hide
      </button>
    </div>
  )
}
