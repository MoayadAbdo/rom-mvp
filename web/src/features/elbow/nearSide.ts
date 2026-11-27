import { MIN_VISIBILITY } from '../../thresholds'
import type { Point3D } from '../../geometry/types'
import type { Side } from './elbowAngle'

const NOSE = 0
const SHOULDERS = [11, 12]
/** Nose must sit at least this far (fraction of picture width) to one side of the shoulders. */
const MIN_OFFSET = 0.01

/**
 * Which arm is nearest the camera in a side view, from where the person faces.
 * Facing the picture's right means their right side is toward the camera (camera frames
 * are not mirrored; only the screen preview is). Null when the face isn't seen clearly
 * or the person faces the camera.
 *
 * Works from joint positions, not model scores: RTMPose gives hidden joints high scores.
 */
export function nearSide(image: Point3D[]): Side | null {
  const nose = image[NOSE]
  const [ls, rs] = SHOULDERS.map((i) => image[i])
  if (!nose || nose.visibility < MIN_VISIBILITY) return null
  const offset = nose.x - (ls.x + rs.x) / 2
  if (Math.abs(offset) < MIN_OFFSET) return null
  return offset > 0 ? 'right' : 'left'
}
