import type { Point3D } from '../../geometry/types'
import { facingSign } from '../body/nearSide'
import type { Side } from '../body/side'
import { spineDown } from './shoulderAngle'

const SHOULDER = { left: 11, right: 12 } as const
const ELBOW = { left: 13, right: 14 } as const
const WRIST = { left: 15, right: 16 } as const
const HIP = { left: 23, right: 24 } as const
/** A backward or inward reading past this is really the arm raised over the top the other way. */
const OVER_THE_TOP = 120

type Vec = { x: number; y: number }
const vec = (from: Point3D, to: Point3D, aspect: number): Vec => ({ x: (to.x - from.x) * aspect, y: to.y - from.y })
const length = (v: Vec) => Math.hypot(v.x, v.y)
const degrees = (rad: number) => (rad * 180) / Math.PI

/**
 * Signed angle from `down` to `limb`, in (-180, 180]: positive when the limb turns toward
 * `toward` (+1 = the picture's right). Picture y points down.
 */
export function signedFrom(down: Vec, limb: Vec, toward: 1 | -1): number {
  const cross = down.x * limb.y - down.y * limb.x
  const dot = down.x * limb.x + down.y * limb.y
  return -toward * degrees(Math.atan2(cross, dot))
}

/** Upper arm against the trunk line (shoulder → hip), signed toward `toward`. */
function armFromTrunk(image: Point3D[], side: Side, aspect: number, toward: 1 | -1) {
  const shoulder = image[SHOULDER[side]]
  return signedFrom(vec(shoulder, image[HIP[side]], aspect), vec(shoulder, image[ELBOW[side]], aspect), toward)
}

/** Turns a raise the usual way (+) into one the other way: negative means the usual way. */
function otherWay(signed: number): number {
  const back = -signed
  return back > OVER_THE_TOP ? back - 360 : back
}

/**
 * Forward raise seen from the side (flexion), in degrees: 0 = hanging down, 180 = straight up,
 * negative = the arm is behind the body (it went the other way). NaN if the facing can't be told.
 */
export function shoulderFlexion2D(image: Point3D[], side: Side, aspect: number): number {
  const forward = facingSign(image, aspect)
  if (forward === null) return NaN
  const signed = armFromTrunk(image, side, aspect, forward)
  // Just past straight up reads as about -180; keep it as just over +180.
  return signed < -OVER_THE_TOP ? signed + 360 : signed
}

/**
 * Backward raise seen from the side (extension), in degrees. Negative = the arm is in front
 * of the body. NaN if the facing can't be told.
 */
export function shoulderExtension2D(image: Point3D[], side: Side, aspect: number): number {
  const forward = facingSign(image, aspect)
  return forward === null ? NaN : otherWay(armFromTrunk(image, side, aspect, forward))
}

/**
 * Rotation in the 90/90 position seen from the side: arm out at shoulder height, elbow bent,
 * forearm pointing forward = 0. Positive = forearm turned up (external), negative = down (internal).
 */
export function shoulderRotation2D(image: Point3D[], side: Side, aspect: number, facing?: 1 | -1 | null): number {
  const forward = facing === undefined ? facingSign(image, aspect) : facing
  if (forward === null) return NaN
  const down = vec(image[SHOULDER[side]], image[HIP[side]], aspect)
  const fromDown = signedFrom(down, vec(image[ELBOW[side]], image[WRIST[side]], aspect), forward)
  // Turned up past straight up reads as about -180; keep it as just over +180.
  const turned = fromDown < -OVER_THE_TOP ? fromDown + 360 : fromDown
  return turned - 90
}

export const shoulderExternalRotation2D = (image: Point3D[], side: Side, aspect: number, facing?: 1 | -1 | null) =>
  shoulderRotation2D(image, side, aspect, facing)

export const shoulderInternalRotation2D = (image: Point3D[], side: Side, aspect: number, facing?: 1 | -1 | null) =>
  -shoulderRotation2D(image, side, aspect, facing)

/**
 * Is the arm out to the side at shoulder height, pointing at the camera? Seen from the side the
 * upper arm then looks short and the elbow sits level with the shoulder. Sizes are shares of
 * the torso on screen. Level 0.25: on held Panoptic 90/90 frames the model reads the elbow a median
 * 0.20 off shoulder height (true 0.13), so 0.2 refused half of them; held rotations locked 10/15 at
 * 0.2, 12/15 at 0.25.
 */
export function armOutTowardCamera(image: Point3D[], side: Side, aspect: number, level = 0.25, short = 0.4): boolean {
  const shoulder = image[SHOULDER[side]]
  const torso = length(vec(shoulder, image[HIP[side]], aspect))
  const upperArm = vec(shoulder, image[ELBOW[side]], aspect)
  return torso > 0 && Math.abs(upperArm.y) <= level * torso && length(upperArm) <= short * torso
}

/** Past straight up by up to this much is the arm over the head; further round is across the body. */
const OVER_THE_HEAD = 45
const OTHER: Record<Side, Side> = { left: 'right', right: 'left' }
/**
 * An arm resting on the trunk reads this far out: the shoulder→elbow line leans out from the spine's
 * (563 COCO arms, the development half: median 8.9°). Taken off below 90°, fading to nothing there,
 * so the resting arm reads about 0° (held-out arms at the side: median 1.3°).
 */
const AT_SIDE_LEAN = 8.9
/** Further across the body than this is an arm raised across the chest, not adduction: not counted. */
const ACROSS_MAX = 45

/**
 * Adduction/abduction seen from the front or the back, one scale against a line parallel to the
 * spine: 0 = arm resting at the side, 180 = straight up, negative = across the body; raising it out
 * to the side is abduction, bringing it back down is adduction. Out to the side is away from the
 * other shoulder, so it works facing the camera or with the back to it. Over the head past straight
 * up reads 180; further across than 45° reads 0 (not counted).
 */
export function shoulderAdductionAbduction2D(image: Point3D[], side: Side, aspect: number): number {
  const shoulder = image[SHOULDER[side]]
  const out: 1 | -1 = shoulder.x >= image[SHOULDER[OTHER[side]]].x ? 1 : -1
  const signed = signedFrom(spineDown(image, aspect), vec(shoulder, image[ELBOW[side]], aspect), out)
  const raised = signed < -(180 - OVER_THE_HEAD) ? signed + 360 : signed
  if (raised < -ACROSS_MAX) return 0
  const level = Math.min(180, raised)
  return level >= 90 ? level : ((level - AT_SIDE_LEAN) * 90) / (90 - AT_SIDE_LEAN)
}
