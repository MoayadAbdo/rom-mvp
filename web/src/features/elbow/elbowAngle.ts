import { flexionAngle } from '../../geometry/angle'
import type { Point3D } from '../../geometry/types'

import type { Side } from '../body/side'

export type { Side }

// MediaPipe Pose landmark numbers.
export const ARM = {
  left: { shoulder: 11, elbow: 13, wrist: 15 },
  right: { shoulder: 12, elbow: 14, wrist: 16 },
} as const

export const armPoints = (points: Point3D[], side: Side) => {
  const { shoulder, elbow, wrist } = ARM[side]
  return [points[shoulder], points[elbow], points[wrist]]
}

/** Lowest visibility (0–1) among shoulder, elbow and wrist. */
export const armVisibility = (image: Point3D[], side: Side) =>
  Math.min(...armPoints(image, side).map((p) => p?.visibility ?? 0))

/**
 * Elbow flexion (0 = straight) from picture points. aspect = picture width / height.
 * Tested at a median 5° error, against 17° for the 3D points (depth is only a guess).
 */
export function elbowFlexion2D(image: Point3D[], side: Side, aspect: number): number {
  const [s, e, w] = armPoints(image, side).map((p) => ({ x: p.x * aspect, y: p.y, z: 0 }))
  return flexionAngle(s, e, w)
}

/** Same angle from the model's 3D guess. For comparison only. */
export function elbowFlexion3D(world: Point3D[], side: Side): number {
  const [s, e, w] = armPoints(world, side)
  return flexionAngle(s, e, w)
}
