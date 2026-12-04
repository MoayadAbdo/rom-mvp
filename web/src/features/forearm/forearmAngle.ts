import type { Point3D } from '../../geometry/types'
import type { Side } from '../body/side'
import { HAND } from '../wrist/handIndex'

type Vec = { x: number; y: number }
/** Picture point with x stretched to pixels' shape (aspect = width ÷ height). */
const px = (p: Point3D, aspect: number): Vec => ({ x: p.x * aspect, y: p.y })
const minus = (a: Vec, b: Vec): Vec => ({ x: a.x - b.x, y: a.y - b.y })
const length = (v: Vec) => Math.hypot(v.x, v.y)
const degrees = (rad: number) => (rad * 180) / Math.PI

/**
 * With a fist the knuckle line doesn't sit quite where the goniometer goes (across the wrist): on the
 * FreiHAND hands (MANO hand model) it is turned a median 14.5° toward supination when the wrist
 * line is upright (12.8–19.5° for 8 in 10 closed hands). Taken off so thumb-up reads about 0°.
 * Not yet checked on real people.
 */
export const KNUCKLE_LINE_OFFSET = 14.5

/**
 * The knuckle line (little-finger knuckle → index knuckle, toward the thumb) in the picture, degrees
 * from straight up, clockwise positive. With the forearm pointing at the camera it turns like the
 * pencil in the textbook's pencil method.
 */
export function knuckleLineAngle(image: Point3D[], aspect: number): number {
  const line = minus(px(image[HAND.indexKnuckle], aspect), px(image[HAND.littleKnuckle], aspect))
  return degrees(Math.atan2(line.x, -line.y))
}

/**
 * Forearm supination (positive, palm turning up) or pronation (negative), seen end-on with the camera
 * in front. Frames aren't mirrored, so the person's right is the picture's left: a right forearm
 * turning palm-up turns the knuckle line toward the picture's left (counter-clockwise), a left one
 * clockwise.
 */
export function forearmSupination2D(image: Point3D[], side: Side, aspect: number): number {
  const turn = knuckleLineAngle(image, aspect)
  return (side === 'right' ? -turn : turn) - KNUCKLE_LINE_OFFSET
}

/**
 * Fist pointing at the camera: the hand's bone (wrist → middle knuckle) looks short next to the
 * knuckle line. On FreiHAND (hand model's points) the ratio is a median 0.34 within 15° of pointing
 * at the camera and 0.66 at 15–30°, but 1.0 or more for 9 in 10 hands turned 45–60° away, so 1.0
 * leaves a wide margin and doesn't flicker in the intended pose.
 */
export function fistTowardCamera(image: Point3D[], aspect: number, most = 1): boolean {
  const bone = length(minus(px(image[HAND.middleKnuckle], aspect), px(image[HAND.wrist], aspect)))
  const knuckles = length(minus(px(image[HAND.indexKnuckle], aspect), px(image[HAND.littleKnuckle], aspect)))
  return bone <= most * knuckles
}
