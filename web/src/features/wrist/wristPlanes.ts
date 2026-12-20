import type { Point3D } from '../../geometry/types'
import type { Side } from '../body/side'
import { HAND } from './handIndex'
import { wristAngle2D } from './wristAngle'

const ELBOW = { left: 13, right: 14 } as const
const WRIST = { left: 15, right: 16 } as const

type Vec = { x: number; y: number }
/** Picture point with x stretched to pixels' shape (aspect = width ÷ height). */
const px = (p: Point3D, aspect: number): Vec => ({ x: p.x * aspect, y: p.y })
const minus = (a: Vec, b: Vec): Vec => ({ x: a.x - b.x, y: a.y - b.y })
const length = (v: Vec) => Math.hypot(v.x, v.y)
const degrees = (rad: number) => (rad * 180) / Math.PI

const forearm = (image: Point3D[], side: Side, aspect: number) => minus(px(image[WRIST[side]], aspect), px(image[ELBOW[side]], aspect))
const metacarpal = (image: Point3D[], aspect: number) => minus(px(image[HAND.middleKnuckle], aspect), px(image[HAND.wrist], aspect))
const knuckleSpread = (image: Point3D[], aspect: number) => length(minus(px(image[HAND.littleKnuckle], aspect), px(image[HAND.indexKnuckle], aspect)))

/** Wrist angle toward `toward` (a picture direction, pixels' shape). */
function angleToward(image: Point3D[], side: Side, aspect: number, toward: Vec): number {
  const p = (i: number) => px(image[i], aspect)
  return wristAngle2D(p(ELBOW[side]), p(WRIST[side]), p(HAND.wrist), p(HAND.middleKnuckle), toward)
}

/** Toward the little finger, seen in the picture (works for palm or back of the hand toward the camera). */
const littleFingerWay = (image: Point3D[], aspect: number) => minus(px(image[HAND.littleKnuckle], aspect), px(image[HAND.indexKnuckle], aspect))

/**
 * Hand length over knuckle width (wrist → middle knuckle ÷ index → little knuckle), true 3D
 * median on FreiHAND's 3,960 hands (10th–90th: 1.38–1.54).
 */
const HAND_PROPORTION = 1.45

/**
 * Ulnar deviation (positive) or radial (negative): hand tilted toward the little finger or the thumb,
 * with the palm (or back) toward the camera.
 * A hand also bent toward the camera looks shorter, which makes the plain picture angle read high
 * (30° read as 35° when tipped 30–45°). The knuckle width doesn't shrink with that bend, so when the
 * hand looks shorter than HAND_PROPORTION × knuckle width, the tilt = asin(sideways ÷ that length)
 * (on FreiHAND hands tipped 30–45°: +5.3° → +0.6°). Otherwise it's the plain angle, which is exact
 * square-on. A palm seen at a slant (knuckles look narrow) can't be corrected reliably, so
 * PALM_SQUARE refuses those views instead (see handSquareOn).
 */
export function wristDeviation2D(image: Point3D[], side: Side, aspect: number): number {
  const f = forearm(image, side, aspect)
  const m = metacarpal(image, aspect)
  const along = length(f)
  if (along === 0) return NaN
  const forward = (f.x * m.x + f.y * m.y) / along
  const sideways = (f.x * m.y - f.y * m.x) / along
  const fromWidth = HAND_PROPORTION * knuckleSpread(image, aspect)
  const tipped = length(m) < fromWidth
  const tilt = tipped
    ? degrees(Math.asin(Math.max(-1, Math.min(1, sideways / fromWidth))))
    : degrees(Math.atan2(sideways, forward))
  // Positive toward the little finger, whichever side of the picture it is on.
  const way = littleFingerWay(image, aspect)
  return f.x * way.y - f.y * way.x < 0 ? -tilt : tilt
}

/**
 * Palm square to the camera, not slanted: the knuckles look nearly as wide as the hand's length
 * suggests. Square-on the knuckle width is about 0.69 of the hand's length (1 ÷ HAND_PROPORTION);
 * at 0.58 the palm is turned about 35° away, where a 40° tilt starts to read ~5° low.
 */
export const handSquareOn = (image: Point3D[], aspect: number, least = 0.58) =>
  knuckleSpread(image, aspect) >= least * length(metacarpal(image, aspect))

/**
 * Where the palm faces in the picture, for each setup.
 * Table: forearm on the table, palm down. Upright: forearm up, little finger toward the camera,
 * so the palm faces the other arm; camera frames aren't mirrored, so a right palm faces the picture's right.
 */
export const PALM_WAY = {
  table: (): Vec => ({ x: 0, y: 1 }),
  upright: (side: Side): Vec => ({ x: side === 'right' ? 1 : -1, y: 0 }),
}

/** Wrist flexion (positive, toward the palm) or extension (negative), hand seen edge-on. */
export const wristFlexion2D = (palmWay: (side: Side) => Vec) => (image: Point3D[], side: Side, aspect: number) =>
  angleToward(image, side, aspect, palmWay(side))

/** Forearm within `tolerance` degrees of straight up in the picture, wrist above the elbow. */
export function forearmUpright(image: Point3D[], side: Side, aspect: number, tolerance = 45): boolean {
  const f = forearm(image, side, aspect)
  return f.y < 0 && degrees(Math.atan2(Math.abs(f.x), -f.y)) <= tolerance
}

/** Forearm within `tolerance` degrees of level in the picture. */
export function forearmLevel(image: Point3D[], side: Side, aspect: number, tolerance = 35): boolean {
  const f = forearm(image, side, aspect)
  return degrees(Math.atan2(Math.abs(f.y), Math.abs(f.x))) <= tolerance
}

/** Hand seen from its edge: the knuckles nearly line up behind each other. */
export const handEdgeOn = (image: Point3D[], aspect: number, most = 0.45) =>
  knuckleSpread(image, aspect) <= most * length(metacarpal(image, aspect))

/** The knuckle line's part square to the hand's line (wrist → middle knuckle), as a share of the hand's length. */
export function knuckleAcross(image: Point3D[], aspect: number): number {
  const m = metacarpal(image, aspect)
  const k = littleFingerWay(image, aspect)
  return Math.abs(m.x * k.y - m.y * k.x) / (length(m) ** 2)
}

/**
 * Forearm lying in the picture, not pointing at the camera: it looks well over the hand bone's
 * length. In view it's about 2.5× (COCO-WholeBody labels, median); pointed at the camera it looks
 * much shorter and the wrist angle reads wrong (58° in a live test, laptop camera along the forearm).
 * 1.4 lets through about 90% of upright forearms in phone photos (HaGRID).
 */
export const forearmAcross = (image: Point3D[], side: Side, aspect: number, least = 1.4) =>
  length(forearm(image, side, aspect)) >= least * length(metacarpal(image, aspect))
