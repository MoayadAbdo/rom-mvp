import { useState } from 'react'
import type { Movement } from '../features/rom/RomSession'
import { MoveGuide } from './MoveGuide'

/** Small demo over the camera: plays the movement once and holds the end pose. Tap to replay. */
export function DemoInset({ movement, stepKey }: { movement: Movement; stepKey: string }) {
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
        <MoveGuide key={`${stepKey}-${replays}`} movement={movement} />
      </button>
      <button className="demo-hide" onClick={() => setHidden(true)}>
        Hide
      </button>
    </div>
  )
}
