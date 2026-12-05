import type { Point3D } from '../../geometry/types'
import type { Side } from '../body/side'

const PARTS = {
  left: { shoulder: 11, elbow: 13, wrist: 15, hip: 23 },
  right: { shoulder: 12, elbow: 14, wrist: 16, hip: 24 },
} as const

/** Upper arm and forearm against the same-side trunk (shoulder → hip), as the picture shows them. */
export interface ArmLengths {
  upper: number
  fore: number
}

/** Below this the arm counts as straight, for learning its full lengths. */
export const STRAIGHT_BELOW = 20
/**
 * A bend toward the camera shortens the arm in the picture. On CMU Panoptic (10 people, true 3D),
 * refusing either part under 70% of its straight length kept 97% of bends seen square-on and
 * dropped 97% of edge-on ones: kept readings 5.8° median, 70% under 9° (all bends: 14.3°, 38%).
 */
export const LEAST_SHARE = 0.7
/** The arm counts as bent (worth checking) from here. */
const BENT_FROM = 30
/** Straight frames kept per arm; the full length is their 90th percentile, so one bad frame doesn't set it. */
const KEPT = 45

export function armLengths(image: Point3D[], side: Side, aspect: number): ArmLengths | null {
  const p = PARTS[side]
  const at = (i: number) => ({ x: image[i].x * aspect, y: image[i].y })
  const length = (a: number, b: number) => Math.hypot(at(a).x - at(b).x, at(a).y - at(b).y)
  const trunk = length(p.shoulder, p.hip)
  if (!(trunk > 0)) return null
  return { upper: length(p.shoulder, p.elbow) / trunk, fore: length(p.elbow, p.wrist) / trunk }
}

const percentile90 = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(0.9 * (xs.length - 1))]

/** Learns each arm's full lengths while it hangs straight (the start position). */
export class StraightArm {
  private readonly seen: Record<Side, ArmLengths[]> = { left: [], right: [] }

  update(image: Point3D[], side: Side, aspect: number, elbowAngle: number | null) {
    if (elbowAngle === null || elbowAngle >= STRAIGHT_BELOW) return
    const lengths = armLengths(image, side, aspect)
    if (!lengths) return
    const kept = this.seen[side]
    kept.push(lengths)
    if (kept.length > KEPT) kept.shift()
  }

  /** Null until the arm has been seen straight. */
  lengths(side: Side): ArmLengths | null {
    const kept = this.seen[side]
    if (kept.length < 5) return null
    return { upper: percentile90(kept.map((k) => k.upper)), fore: percentile90(kept.map((k) => k.fore)) }
  }

  reset() {
    this.seen.left = []
    this.seen.right = []
  }
}

/**
 * Is the elbow bending across the camera's view (as a side-on camera sees a forward bend), not toward
 * it? Null when it can't be told: the arm not seen straight yet, or not bent enough to matter.
 */
export function bendsAcross(image: Point3D[], side: Side, aspect: number, straight: ArmLengths | null, elbowAngle: number | null): boolean | null {
  if (!straight || elbowAngle === null || elbowAngle < BENT_FROM) return null
  const now = armLengths(image, side, aspect)
  if (!now) return null
  return now.upper >= LEAST_SHARE * straight.upper && now.fore >= LEAST_SHARE * straight.fore
}
