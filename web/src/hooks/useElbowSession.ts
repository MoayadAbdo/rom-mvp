import { useCallback, useEffect, useRef, useState } from 'react'
import { ANGLE_UI_INTERVAL_MS, MIN_VISIBILITY } from '../config'
import { armVisibility, elbowFlexion2D, elbowFlexion3D, type Side } from '../features/elbow/elbowAngle'
import { elbowChecks, type Camera, type Check } from '../features/elbow/elbowChecks'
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
  /** People in view; only the followed one is measured. */
  people: number
  side: Side
  checks: Check[]
  debug: Debug
}

const EMPTY: ElbowReading = {
  angle: null,
  people: 0,
  side: 'left',
  checks: [],
  debug: { raw2d: null, raw3d: null, fps: 0, visibility: 0 },
}

/**
 * Turns pose frames into a steady elbow angle and the position checklist.
 * handleFrame returns the values for this frame; the screen copy updates 10× a second.
 */
export function useElbowSession(choice: SideChoice) {
  const [reading, setReading] = useState<ElbowReading>(EMPTY)
  const choiceRef = useRef(choice)
  choiceRef.current = choice
  const side = useRef<Side>('left')
  const smoother = useRef(new AngleSmoother())
  const lastUpdate = useRef(0)
  const frames = useRef(0)

  useEffect(() => smoother.current.reset(), [choice])

  const handleFrame = useCallback((frame: PoseFrame | null, aspect: number, timeMs: number, camera: Camera = {}) => {
    frames.current += 1
    if (frame) {
      const next = pickSide(frame.image, choiceRef.current, side.current)
      if (next !== side.current) smoother.current.reset()
      side.current = next
    }
    const visibility = frame ? armVisibility(frame.image, side.current) : 0
    const seen = frame !== null && visibility >= MIN_VISIBILITY
    const raw2d = seen ? elbowFlexion2D(frame.image, side.current, aspect) : null
    // The steadied angle is for the screen; readings use the raw angle (no delay).
    const angle = smoother.current.update(raw2d, timeMs)
    const checks = elbowChecks(frame?.image ?? null, side.current, aspect, camera)

    const elapsed = timeMs - lastUpdate.current
    if (elapsed >= ANGLE_UI_INTERVAL_MS) {
      const fps = lastUpdate.current ? (frames.current * 1000) / elapsed : 0
      lastUpdate.current = timeMs
      frames.current = 0
      setReading({
        angle,
        people: frame?.people ?? 0,
        side: side.current,
        checks,
        debug: {
          raw2d,
          raw3d: seen && frame.world ? elbowFlexion3D(frame.world, side.current) : null,
          fps,
          visibility,
        },
      })
    }
    return { angle, raw: raw2d, positionOk: checks.every((c) => c.ok) }
  }, [])

  return { ...reading, handleFrame }
}
