import type { Point3D } from '../../geometry/types'

/**
 * Shoulder width ÷ torso length on screen: about 0.75 facing the camera, near 0 side-on.
 * Side-on needs ≤ 0.35 (within about 25° of a true side view); facing needs ≥ 0.55.
 */
export const MAX_SIDE_RATIO = 0.35
export const MIN_FRONT_RATIO = 0.55

export const TURN_SIDEWAYS = 'Turn sideways so the camera sees the arm from the side'
export const FACE_CAMERA = 'Face the camera'

export function shoulderRatio(image: Point3D[] | null, aspect: number): number {
  if (!image) return Infinity
  const [ls, rs, lh, rh] = [11, 12, 23, 24].map((i) => image[i])
  const width = Math.abs(ls.x - rs.x) * aspect
  const torso = Math.hypot(((ls.x + rs.x - lh.x - rh.x) / 2) * aspect, (ls.y + rs.y - lh.y - rh.y) / 2)
  return torso > 0 ? width / torso : Infinity
}
