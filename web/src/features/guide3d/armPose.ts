import type { Side } from '../body/side'
import type { FingerName } from '../movements/types'
import { blendHands, FINGER_NAMES, fingerSegments, type HandJoints, thumbSegments } from './handPose'
import { type Vec3, axisToward, normalize, rotate, scale } from './vec'

// Person frame: x = the person's left, y = up, z = forward (the way they face).
export const UP: Vec3 = [0, 1, 0]
export const DOWN: Vec3 = [0, -1, 0]
export const FORWARD: Vec3 = [0, 0, 1]
export const BACK: Vec3 = [0, 0, -1]
export const lateral = (side: Side): Vec3 => (side === 'right' ? [-1, 0, 0] : [1, 0, 0])
export const medial = (side: Side): Vec3 => scale(lateral(side), -1)

/** Joint angles of one arm in degrees, counted from hanging relaxed with the thumb forward. */
export interface ArmAngles {
  /** Horizontal direction the arm is raised toward. */
  toward: Vec3
  /** How far the upper arm is raised from hanging. */
  raise: number
  /** Upper arm turned about its length: + = outward (external rotation). */
  turn: number
  /** Elbow bend: 0 = straight. */
  elbow: number
  /** Forearm turn: + = palm forward when hanging (supination), − = palm back (pronation). */
  forearm: number
  /** Wrist bent toward the palm (+, flexion) or the back of the hand (−). */
  wristBend: number
  /** Wrist tilted toward the little finger (+, ulnar) or the thumb (−). */
  wristTilt: number
  /** Fingers held together and bent this much at the knuckles. */
  fingerCurl: number
  /** Every finger and thumb joint, when the movement is in the hand (fingers, thumb, a fist); replaces fingerCurl. */
  hand?: HandJoints
}

/** A part's direction (toward its far end) and the way its front faces. */
export interface Segment {
  dir: Vec3
  front: Vec3
}

export interface ArmPose {
  /** Front = the elbow crease. */
  upperArm: Segment
  /** Front = the palm side. */
  forearm: Segment
  /** Front = the palm. */
  hand: Segment
  /** Direction the thumb side of the hand faces. */
  thumb: Vec3
  /** Each finger's three bones and the thumb's three, when the angles give every hand joint. */
  fingers?: Record<FingerName, Segment[]>
  thumbBones?: Segment[]
}

export const HANGING: ArmAngles = { toward: FORWARD, raise: 0, turn: 0, elbow: 0, forearm: 0, wristBend: 0, wristTilt: 0, fingerCurl: 12 }

const turnSegment = (s: Segment, axis: Vec3, deg: number): Segment => ({ dir: rotate(s.dir, axis, deg), front: rotate(s.front, axis, deg) })

/**
 * Directions of the upper arm, forearm and hand for the given joint angles.
 * Built from the hanging arm, hand first, each joint turning everything beyond it.
 */
export function armPose(a: ArmAngles, side: Side): ArmPose {
  const m = medial(side)
  let upperArm: Segment = { dir: DOWN, front: FORWARD }
  let forearm: Segment = { dir: DOWN, front: m }
  let hand: Segment = { dir: DOWN, front: m }
  let thumb: Vec3 = FORWARD

  const bend = axisToward(hand.dir, hand.front)
  hand = turnSegment(hand, bend, a.wristBend)
  thumb = rotate(thumb, bend, a.wristBend)
  const tilt = axisToward(hand.dir, scale(thumb, -1))
  hand = turnSegment(hand, tilt, a.wristTilt)
  thumb = rotate(thumb, tilt, a.wristTilt)

  const beyond = (axis: Vec3, deg: number, withUpper: boolean) => {
    if (withUpper) upperArm = turnSegment(upperArm, axis, deg)
    forearm = turnSegment(forearm, axis, deg)
    hand = turnSegment(hand, axis, deg)
    thumb = rotate(thumb, axis, deg)
  }
  // forearm about its length: supination turns the palm from the thigh to the front
  const roll = axisToward(m, FORWARD)
  forearm = { dir: forearm.dir, front: rotate(forearm.front, roll, a.forearm) }
  hand = turnSegment(hand, roll, a.forearm)
  thumb = rotate(thumb, roll, a.forearm)
  beyond(axisToward(DOWN, FORWARD), a.elbow, false)
  beyond(axisToward(FORWARD, lateral(side)), a.turn, true)
  if (a.raise !== 0) beyond(axisToward(DOWN, normalize(a.toward)), a.raise, true)
  if (!a.hand) return { upperArm, forearm, hand, thumb }
  const joints = a.hand
  const fingers = Object.fromEntries(FINGER_NAMES.map((f) => [f, fingerSegments(hand, thumb, f, joints.fingers[f])])) as Record<FingerName, Segment[]>
  return { upperArm, forearm, hand, thumb, fingers, thumbBones: thumbSegments(hand, thumb, joints) }
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t

/** Angles part way (t = 0..1) between two sets. */
export function blendAngles(a: ArmAngles, b: ArmAngles, t: number): ArmAngles {
  const toward = normalize([lerp(a.toward[0], b.toward[0], t), 0, lerp(a.toward[2], b.toward[2], t)])
  return {
    toward,
    raise: lerp(a.raise, b.raise, t),
    turn: lerp(a.turn, b.turn, t),
    elbow: lerp(a.elbow, b.elbow, t),
    forearm: lerp(a.forearm, b.forearm, t),
    wristBend: lerp(a.wristBend, b.wristBend, t),
    wristTilt: lerp(a.wristTilt, b.wristTilt, t),
    fingerCurl: lerp(a.fingerCurl, b.fingerCurl, t),
    hand: a.hand && b.hand ? blendHands(a.hand, b.hand, t) : (a.hand ?? b.hand),
  }
}
