import { interiorAngle } from '../../geometry/angle'
import type { Point3D } from '../../geometry/types'
import type { Side } from '../body/side'

// MediaPipe Pose landmark numbers.
export const SHOULDER_POINTS = {
  left: { hip: 23, shoulder: 11, elbow: 13 },
  right: { hip: 24, shoulder: 12, elbow: 14 },
} as const

/**
 * Straight down along the trunk, parallel to the spine (middle of the shoulders → middle of
 * the hips), aspect-corrected. Seen from the front this is where a goniometer's stationary arm
 * goes; the same-side shoulder→hip line leans in (hips are narrower), about 8.5° on 4,954
 * upright COCO arms.
 */
export function spineDown(image: Point3D[], aspect: number): { x: number; y: number } {
  const [ls, rs, lh, rh] = [11, 12, 23, 24].map((i) => image[i])
  return { x: ((lh.x + rh.x - ls.x - rs.x) / 2) * aspect, y: (lh.y + rh.y - ls.y - rs.y) / 2 }
}

/** Hip, shoulder, elbow for one side. */
export const shoulderPoints = (points: Point3D[], side: Side) => {
  const { hip, shoulder, elbow } = SHOULDER_POINTS[side]
  return [points[hip], points[shoulder], points[elbow]]
}

/**
 * How far the arm is raised: the angle at the shoulder between the trunk (toward the hip)
 * and the upper arm (toward the elbow), from picture points. 0° = hanging down, 180° = straight up.
 * Seen from the side this is forward raise (flexion); from the front, side raise (abduction).
 */
export function shoulderRaise2D(image: Point3D[], side: Side, aspect: number): number {
  const [h, s, e] = shoulderPoints(image, side).map((p) => ({ x: p.x * aspect, y: p.y, z: 0 }))
  return interiorAngle(h, s, e)
}

