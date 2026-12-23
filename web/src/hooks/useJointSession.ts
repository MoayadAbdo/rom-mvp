import { useCallback, useEffect, useRef, useState } from 'react'
import { ANGLE_UI_INTERVAL_MS, MIN_VISIBILITY } from '../config'
import { FacingMemory } from '../features/body/facingMemory'
import { facingSign } from '../features/body/nearSide'
import { pickSide, type SideChoice } from '../features/body/pickSide'
import type { Side } from '../features/body/side'
import { ElbowAtSide, startHoldOf } from '../features/elbow/elbowAtSide'
import { StraightArm } from '../features/elbow/straightArm'
import { movementChecks, type Camera, type Check } from '../features/movements/movementChecks'
import type { MovementSpec } from '../features/movements/types'
import type { SessionState } from '../features/rom/RomSession'
import { AngleSmoother } from '../smoothing/AngleSmoother'
import type { PoseFrame } from '../vision/PoseTracker'

export interface Debug {
  raw2d: number | null
  raw3d: number | null
  fps: number
  visibility: number
}

export interface JointReading {
  angle: number | null
  /** People in view; only the followed one is measured. */
  people: number
  side: Side
  checks: Check[]
  debug: Debug
}

const EMPTY: JointReading = {
  angle: null,
  people: 0,
  side: 'left',
  checks: [],
  debug: { raw2d: null, raw3d: null, fps: 0, visibility: 0 },
}

/**
 * Turns pose frames into a steady angle for the chosen movement, and its position checklist.
 * handleFrame returns this frame's values; the screen copy updates 10× a second.
 */
export function useJointSession(spec: MovementSpec, choice: SideChoice, session: SessionState) {
  const [reading, setReading] = useState<JointReading>(EMPTY)
  const specRef = useRef(spec)
  specRef.current = spec
  const choiceRef = useRef(choice)
  choiceRef.current = choice
  const sessionRef = useRef(session)
  sessionRef.current = session
  const side = useRef<Side>('left')
  const smoother = useRef(new AngleSmoother())
  const lastUpdate = useRef(0)
  const frames = useRef(0)
  const straightArm = useRef(new StraightArm())
  const elbowAtSide = useRef(new ElbowAtSide())
  const facingMemory = useRef(new FacingMemory())

  useEffect(() => {
    smoother.current.reset()
    straightArm.current.reset()
    elbowAtSide.current.reset()
    facingMemory.current.reset()
  }, [choice, spec])

  const handleFrame = useCallback((frame: PoseFrame | null, aspect: number, timeMs: number, camera: Camera = {}) => {
    const s = specRef.current
    frames.current += 1
    if (frame) {
      const next = pickSide(frame.image, choiceRef.current, side.current, aspect)
      if (next !== side.current) {
        smoother.current.reset()
        facingMemory.current.reset()
      }
      side.current = next
    }
    const points = s.measured(side.current)
    const visibility = frame ? Math.min(...points.map((i) => frame.image[i]?.visibility ?? 0)) : 0
    // Each point against its own limit: some movements accept a lower score for points the model is unsure of.
    const limits = s.lowerLimits?.(side.current)
    const seen = frame !== null && points.every((i) => (frame.image[i]?.visibility ?? 0) >= (limits?.[i] ?? MIN_VISIBILITY))
    const facing = s.remembersFacing ? facingMemory.current.update(frame ? facingSign(frame.image, aspect) : null) : undefined
    // NaN = this frame can't give the angle (e.g. the facing can't be told): same as not seen.
    const measuredAngle = seen ? s.angle(frame.image, side.current, aspect, facing) : NaN
    const raw2d = Number.isFinite(measuredAngle) ? measuredAngle : null
    // The steadied angle is for the screen; readings use the raw angle (no delay).
    const angle = smoother.current.update(raw2d, timeMs)
    // The elbow's bend check needs the arm's straight lengths, learned in the start position.
    if (s.checksBend && seen) straightArm.current.update(frame.image, side.current, aspect, raw2d)
    const atSide = s.checksBend && elbowAtSide.current.update(seen ? frame.image : null, side.current, aspect, startHoldOf(sessionRef.current, side.current))
    const arm = s.checksBend ? { straight: straightArm.current.lengths(side.current), angle: raw2d, atSide } : null
    const checks = movementChecks(frame?.image ?? null, s, side.current, aspect, camera, arm, facing)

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
          raw3d: seen && frame.world && s.angle3d ? s.angle3d(frame.world, side.current) : null,
          fps,
          visibility,
        },
      })
    }
    return { angle, raw: raw2d, positionOk: checks.every((c) => c.ok) }
  }, [])

  return { ...reading, handleFrame }
}
