import { useCallback, useEffect, useRef, useState } from 'react'
import { ANGLE_UI_INTERVAL_MS, HOLD_FRAMES, MIN_VISIBILITY, SMOOTHING_WINDOW } from '../config'
import {
  armVisibility,
  elbowFlexion2D,
  elbowFlexion3D,
  type Side,
} from '../features/elbow/elbowAngle'
import { elbowIssues } from '../features/elbow/elbowFraming'
import { pickSide, type SideChoice } from '../features/elbow/pickSide'
import { AngleSmoother } from '../smoothing/AngleSmoother'
import type { PoseFrame } from '../vision/PoseTracker'

export interface Debug {
  raw2d: number | null
  raw3d: number | null
  fps: number
  visibility: number
}

export interface ElbowReading {
  angle: number | null
  side: Side
  issues: string[]
  debug: Debug
}

const EMPTY: ElbowReading = {
  angle: null,
  side: 'left',
  issues: [],
  debug: { raw2d: null, raw3d: null, fps: 0, visibility: 0 },
}

/** Turns pose frames into a steady elbow angle and a list of position problems. */
export function useElbowSession(choice: SideChoice) {
  const [reading, setReading] = useState<ElbowReading>(EMPTY)
  const choiceRef = useRef(choice)
  choiceRef.current = choice
  const side = useRef<Side>('left')
  const smoother = useRef(new AngleSmoother(SMOOTHING_WINDOW, HOLD_FRAMES))
  const lastUpdate = useRef(0)
  const frames = useRef(0)

  useEffect(() => smoother.current.reset(), [choice])

  const handleFrame = useCallback((frame: PoseFrame | null, aspect: number) => {
    frames.current += 1
    if (frame) {
      const next = pickSide(frame.image, choiceRef.current, side.current)
      if (next !== side.current) smoother.current.reset()
      side.current = next
    }
    const visibility = frame ? armVisibility(frame.image, side.current) : 0
    const seen = frame !== null && visibility >= MIN_VISIBILITY
    const raw2d = seen ? elbowFlexion2D(frame.image, side.current, aspect) : null
    const angle = smoother.current.update(raw2d)

    const now = performance.now()
    const elapsed = now - lastUpdate.current
    if (elapsed < ANGLE_UI_INTERVAL_MS) return
    const fps = lastUpdate.current ? (frames.current * 1000) / elapsed : 0
    lastUpdate.current = now
    frames.current = 0

    setReading({
      angle,
      side: side.current,
      issues: elbowIssues(frame?.image ?? null, side.current, aspect),
      debug: {
        raw2d,
        raw3d: seen ? elbowFlexion3D(frame.world, side.current) : null,
        fps,
        visibility,
      },
    })
  }, [])

  return { ...reading, handleFrame }
}
