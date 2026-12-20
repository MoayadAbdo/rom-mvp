import type { Point3D } from '../../geometry/types'
import { knuckleAcross } from '../wrist/wristPlanes'

/**
 * A fist refused as not side-on is leaning toward the camera, not turned, when its knuckle line runs
 * mostly along the hand. Side-on, a fist's knuckle line lies 0.24 of the hand's length along it
 * (InterHand2.6M, 6 people), so turning alone passes the 0.35 limit at about 0.25 across. On the
 * owner's recording: leaning frames 0.12–0.18 across, turned ones mostly 0.27–0.45.
 */
const LEAN_MOST_ACROSS = 0.25

export const leansTowardCamera = (image: Point3D[], aspect: number) => knuckleAcross(image, aspect) <= LEAN_MOST_ACROSS
