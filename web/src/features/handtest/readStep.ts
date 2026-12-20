import type { Point3D } from '../../geometry/types'
import { MIN_VISIBILITY } from '../../thresholds'
import type { HandIdentity } from '../../vision/hand/HandModel'
import type { Side } from '../body/side'
import { fingerBend2D, fingerJoint, thumbBend2D, thumbJoint } from '../fingers/fingerAngle'
import type { FingerName } from '../movements/types'
import { HAND } from '../wrist/handIndex'
import { handEdgeOn, handSquareOn } from '../wrist/wristPlanes'
import type { HandStep, HandView, JointKey } from './handSteps'
import { leansTowardCamera } from './fistLean'
import { thumbBones, thumbTowardCamera } from './thumbFlat'

/** Knuckles nearly in line: the hand seen from an edge. The palm-turned steps may go up to this. */
const SIDE_ON_SPREAD = 0.55
/**
 * The edge-on steps (the curls and the front finger straight) want the hand nearly square to its
 * edge: within about 25° (MediaPipe's knuckle spread 0.24–0.27 edge-on, 0.37 at 20–30°).
 * InterHand2.6M, bent joints: at 0.55 pointing MCP 14.3° and ring MCP 17.9° off, at 0.35 8.0° and 11.8°.
 */
const EDGE_ON_SPREAD = 0.35
/** Knuckles spread wide: the palm (or back) toward the camera (the thumb test's bar). */
const PALM_ON_SPREAD = 0.4
/**
 * Open-hand steps want the palm turned a little: knuckles at least this spread. FreiHAND, knuckle
 * spread over hand length: 0.24–0.27 edge-on in MediaPipe's points, 0.37 at 20–30°, 0.47 at 30–40°.
 */
const TURNED_SPREAD = 0.32
export const TURN_FIX = 'Turn your palm a little toward the camera, so all four fingers show'

export interface StepFrame {
  /** Hand found and turned the way the step asks. */
  ok: boolean
  /** What to change when not ok. */
  fix: string | null
  /** This frame's angle for each joint whose points are seen. */
  angles: Partial<Record<JointKey, number>>
  /** Palm steps: the thumb bones' lengths in the picture (to tell a thumb pointing at the camera). */
  thumbBones?: number[]
  /** Refused as the other hand (its banner waits: see WrongHandBanner). */
  wrongHand?: boolean
}

const VIEW_FIX: Record<HandView, string> = {
  'thumb-edge': 'Turn your hand so its thumb side faces the camera',
  'little-edge': 'Turn your hand so its little-finger side faces the camera',
  palm: 'Turn your palm toward the camera',
}
export const NO_HAND_FIX = 'Hold your hand up in front of the camera'
export const IN_PICTURE_FIX = 'Keep your whole hand in the picture'
export const otherHandFix = (side: Side) => `Use your ${side} hand`
export const FLAT_THUMB_FIX = 'Keep your thumb flat against your palm'

const BODY_WRIST = { left: 15, right: 16 } as const
/** The hand counts as the other hand's when its wrist is this much nearer the body's other wrist. */
const OTHER_HAND_NEARER = 0.6
/**
 * MediaPipe's own left/right label counts from this score. On the owner's recording it named his own
 * hand the other one at 0.8+ in 0.9% of frames (right hand) and 0% (left), and caught 85–100% of
 * the frames of a real wrong hand.
 */
const LABEL_LEAST = 0.8
/** A curl reading this far backwards (all its joints together) can't be real. */
const BACKWARD_CURL = -60
const VIEW_SIDE: Record<HandView, string> = { 'thumb-edge': 'thumb side to the camera', 'little-edge': 'little-finger side to the camera', palm: 'palm to the camera' }
/** Points this close to the picture's edge are cut off (the model guesses them). */
const EDGE = 0.01

function pointsOf(key: JointKey): [number, number, number] {
  const [part, level] = key.split('-') as [FingerName | 'thumb', 'mp' | 'pip' | 'dip' | 'ip']
  return part === 'thumb' ? thumbJoint(level as 'mp' | 'ip') : fingerJoint(part, level as 'mp' | 'pip' | 'dip')
}

/** Every point the step reads, to draw in amber. */
export const stepPoints = (step: HandStep) => [...new Set(step.needs.flatMap(pointsOf))]

/** The joint's angle seen from this view: from an edge as a goniometer on the side of the finger, the thumb across the palm. */
export function jointAngle(key: JointKey, view: HandView) {
  const points = pointsOf(key)
  if (key.startsWith('thumb')) return thumbBend2D(points)
  return fingerBend2D(points, view === 'little-edge' ? 'little' : 'thumb')
}

/** What to change about how the hand faces the camera, or null when it is right. */
function viewFix(step: HandStep, image: Point3D[], aspect: number): string | null {
  if (step.view === 'palm') return handSquareOn(image, aspect, PALM_ON_SPREAD) ? null : VIEW_FIX.palm
  if (!handEdgeOn(image, aspect, step.turned ? SIDE_ON_SPREAD : EDGE_ON_SPREAD)) return step.leanFix && leansTowardCamera(image, aspect) ? step.leanFix : VIEW_FIX[step.view]
  return step.turned && handEdgeOn(image, aspect, TURNED_SPREAD) ? (step.turnFix ?? TURN_FIX) : null
}

/**
 * The other hand? The body model knows which wrist is which; the hand model doesn't. A left hand
 * read as a right one bends the wrong way on screen, so a curl would read negative and never finish.
 */
function otherHand(image: Point3D[], side: Side, aspect: number, identity?: HandIdentity): boolean {
  const hand = image[HAND.wrist]
  const at = (p: Point3D) => Math.hypot((p.x - hand.x) * aspect, p.y - hand.y)
  const same = image[BODY_WRIST[side]]
  const other = image[BODY_WRIST[side === 'left' ? 'right' : 'left']]
  // Both body wrists on one hand (closer together than the hand is long, seen or not): the body model
  // can't tell which hand it is, so only MediaPipe's own label, when sure, says it's the other one.
  const collapsed = !!same && !!other && Math.hypot((same.x - other.x) * aspect, same.y - other.y) < at(image[HAND.middleKnuckle])
  if (collapsed) return !!identity && identity.side !== side && identity.score >= LABEL_LEAST
  if (!other || other.visibility < MIN_VISIBILITY) return false
  if (!same || same.visibility < MIN_VISIBILITY) return at(other) < 0.15
  return at(other) < OTHER_HAND_NEARER * at(same)
}

const inPicture = (image: Point3D[], points: number[]) => points.every((i) => image[i].x > EDGE && image[i].x < 1 - EDGE && image[i].y > EDGE && image[i].y < 1 - EDGE)

const handSeen = (image: Point3D[]) => [HAND.wrist, HAND.indexKnuckle, HAND.middleKnuckle, HAND.littleKnuckle].every((i) => (image[i]?.visibility ?? 0) >= MIN_VISIBILITY)

/**
 * One frame for one step: is the hand turned right, and the angle of every joint the step reads.
 * `thumbStraight`: the thumb bones' lengths when it was held straight, for steps that keep it flat.
 * `identity`: which hand the hand model takes it for, and how sure it is.
 */
export function readStep(step: HandStep, image: Point3D[] | null, side: Side, aspect: number, thumbStraight?: number[] | null, identity?: HandIdentity): StepFrame {
  if (!image || !handSeen(image)) return { ok: false, fix: NO_HAND_FIX, angles: {} }
  if (otherHand(image, side, aspect, identity)) return { ok: false, fix: otherHandFix(side), angles: {}, wrongHand: true }
  if (!inPicture(image, stepPoints(step))) return { ok: false, fix: IN_PICTURE_FIX, angles: {} }
  const fix = viewFix(step, image, aspect)
  const angles: Partial<Record<JointKey, number>> = {}
  for (const key of [...step.needs, ...step.alsoReads]) {
    if (!pointsOf(key).every((i) => image[i].visibility >= MIN_VISIBILITY)) continue
    const value = jointAngle(key, step.view)(image, side, aspect)
    if (Number.isFinite(value)) angles[key] = value
  }
  // A curl can't really read backwards this far: it's the other hand, or the other side to the camera.
  const seen = step.needs.map((k) => angles[k]).filter((v): v is number => v !== undefined)
  if (step.kind === 'flexion' && seen.length === step.needs.length && seen.reduce((a, b) => a + b, 0) <= BACKWARD_CURL) {
    return { ok: false, fix: `${otherHandFix(side)}, ${VIEW_SIDE[step.view]}`, angles }
  }
  const bones = step.view === 'palm' ? (thumbBones(image, aspect) ?? undefined) : undefined
  if (fix === null && step.flatThumb && bones && thumbStraight && thumbTowardCamera(bones, thumbStraight)) {
    return { ok: false, fix: FLAT_THUMB_FIX, angles, thumbBones: bones }
  }
  return { ok: fix === null, fix, angles, thumbBones: bones }
}

