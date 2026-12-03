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

/** Ulnar deviation (positive) or radial (negative): hand tilted toward the little finger or the thumb. */
export const wristDeviation2D = (image: Point3D[], side: Side, aspect: number) => angleToward(image, side, aspect, littleFingerWay(image, aspect))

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

/** Palm (or back of the hand) toward the camera: knuckles spread across the picture. */
export const handFaceOn = (image: Point3D[], aspect: number, least = 0.4) =>
  knuckleSpread(image, aspect) >= least * length(metacarpal(image, aspect))
