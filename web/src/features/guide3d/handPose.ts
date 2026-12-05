import type { FingerName } from '../movements/types'
import type { Segment } from './armPose'
import { type Vec3, add, axisToward, normalize, rotate, scale } from './vec'

export const FINGER_NAMES: FingerName[] = ['index', 'middle', 'ring', 'little']

/** Bends at a finger's joints, MP, PIP and DIP: 0 = straight, + toward the palm. */
export type FingerBends = [number, number, number]

/** Every finger and thumb joint of one hand, in degrees. */
export interface HandJoints {
  fingers: Record<FingerName, FingerBends>
  /** Thumb's first bone (metacarpal): turned out from alongside the index, in the palm's plane. */
  thumbOut: number
  /** ...and toward the palm side (in front of the palm). */
  thumbForward: number
  /** Thumb MP and IP bends: 0 = straight, + across the palm. */
  thumbMp: number
  thumbIp: number
}

/** How far each finger fans out from the middle finger, + toward the thumb (fingers held together). */
const FAN: Record<FingerName, number> = { index: 3, middle: 0, ring: -3, little: -6 }

const fingersAll = (bends: FingerBends): Record<FingerName, FingerBends> => ({
  index: [...bends],
  middle: [...bends],
  ring: [...bends],
  little: [...bends],
})

/** Fingers and thumb straight, the thumb alongside the index. */
export const FLAT_HAND: HandJoints = { fingers: fingersAll([0, 2, 2]), thumbOut: 14, thumbForward: 22, thumbMp: 4, thumbIp: 4 }

/** A closed fist, the thumb over the front of the index and middle fingers. */
export const FIST: HandJoints = { fingers: fingersAll([85, 100, 55]), thumbOut: 8, thumbForward: 48, thumbMp: 38, thumbIp: 22 }

/** The three bones of a finger, toward its tip; front = the pad side. */
export function fingerSegments(hand: Segment, thumbSide: Vec3, finger: FingerName, bends: FingerBends): Segment[] {
  const fanned = rotate(hand.dir, axisToward(hand.dir, thumbSide), FAN[finger])
  const curl = axisToward(fanned, hand.front)
  let bent = 0
  return bends.map((b) => {
    bent += b
    return { dir: rotate(fanned, curl, bent), front: rotate(hand.front, curl, bent) }
  })
}

/** The thumb's three bones: metacarpal, first and second bone; front = the palm side. */
export function thumbSegments(hand: Segment, thumbSide: Vec3, j: HandJoints): Segment[] {
  const out = rotate(hand.dir, axisToward(hand.dir, thumbSide), j.thumbOut)
  const lift = axisToward(out, hand.front)
  const metacarpal: Segment = { dir: rotate(out, lift, j.thumbForward), front: rotate(hand.front, lift, j.thumbForward) }
  // bending turns the thumb across the palm, toward the little finger's side and in front of the palm
  const across = axisToward(metacarpal.dir, normalize(add(scale(thumbSide, -1), scale(hand.front, 0.45))))
  const bend = (deg: number): Segment => ({ dir: rotate(metacarpal.dir, across, deg), front: rotate(metacarpal.front, across, deg) })
  return [metacarpal, bend(j.thumbMp), bend(j.thumbMp + j.thumbIp)]
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t

export function blendHands(a: HandJoints, b: HandJoints, t: number): HandJoints {
  const fingers = {} as Record<FingerName, FingerBends>
  for (const f of FINGER_NAMES) fingers[f] = a.fingers[f].map((x, k) => lerp(x, b.fingers[f][k], t)) as FingerBends
  return {
    fingers,
    thumbOut: lerp(a.thumbOut, b.thumbOut, t),
    thumbForward: lerp(a.thumbForward, b.thumbForward, t),
    thumbMp: lerp(a.thumbMp, b.thumbMp, t),
    thumbIp: lerp(a.thumbIp, b.thumbIp, t),
  }
}
