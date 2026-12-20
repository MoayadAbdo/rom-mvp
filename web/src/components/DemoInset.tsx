import { useState } from 'react'
import type { Side } from '../features/body/side'
import type { HandEdge } from '../features/fingers/fingerAngle'
import type { FingerName, Figure, Pose } from '../features/movements/types'
import { Guide3D } from './Guide3D'

interface Props {
  figure: Figure
  pose: Pose
  normalEnd?: number
  stepKey: string
  /** The arm this step measures. */
  side?: Side
  /** For finger joints: which finger bends, and which edge of the hand faces the phone. */
  finger?: FingerName
  edge?: HandEdge
}

/** Small demo over the camera: plays the movement once and holds the pose. Tap to replay. */
export function DemoInset({ figure, pose, normalEnd, stepKey, side, finger, edge }: Props) {
  const [replays, setReplays] = useState(0)
  const [hidden, setHidden] = useState(false)
  // Each step plays the demo again in the same 3D scene (a new scene per step cost a WebGL context each).
  const [step, setStep] = useState(stepKey)
  if (step !== stepKey) {
    setStep(stepKey)
    setReplays((n) => n + 1)
  }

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
        <Guide3D figure={figure} finger={finger} edge={edge} pose={pose} normalEnd={normalEnd} side={side} replay={replays} />
      </button>
      <button className="demo-hide" onClick={() => setHidden(true)}>
        Hide
      </button>
    </div>
  )
}
