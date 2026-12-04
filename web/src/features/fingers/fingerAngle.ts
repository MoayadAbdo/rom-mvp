import type { Point3D } from '../../geometry/types'
import type { Side } from '../body/side'
import { HAND, HAND_BASE } from '../wrist/handIndex'
import type { FingerName } from '../movements/types'

/** Which edge of the hand faces the camera when a finger is measured from the side. */
export type HandEdge = 'thumb' | 'little'

type Vec = { x: number; y: number }
const px = (p: Point3D, aspect: number): Vec => ({ x: p.x * aspect, y: p.y })
const minus = (a: Vec, b: Vec): Vec => ({ x: a.x - b.x, y: a.y - b.y })
const degrees = (rad: number) => (rad * 180) / Math.PI

/** Signed angle from u to v in the picture (y points down): + = clockwise on screen. */
function turn(u: Vec, v: Vec): number {
  return degrees(Math.atan2(u.x * v.y - u.y * v.x, u.x * v.x + u.y * v.y))
}

const KNUCKLE: Record<FingerName, number> = { index: 5, middle: 9, ring: 13, little: 17 }
const LEVEL = { mp: 0, pip: 1, dip: 2 } as const

/**
 * The goniometer's arms as hand points: [on the bone before the joint, the joint, on the bone after].
 * MP: wrist → knuckle (the metacarpal) against the first finger bone; PIP and DIP: the finger bones.
 */
export function fingerJoint(finger: FingerName, level: keyof typeof LEVEL): [number, number, number] {
  const k = KNUCKLE[finger]
  const chain = [0, k, k + 1, k + 2, k + 3] // wrist, knuckle (MCP), PIP, DIP, tip
  const at = LEVEL[level]
  return [chain[at], chain[at + 1], chain[at + 2]].map((i) => HAND_BASE + i) as [number, number, number]
}

/** Thumb MP: first metacarpal against the first thumb bone; IP: the two thumb bones. */
export const thumbJoint = (level: 'mp' | 'ip'): [number, number, number] =>
  (level === 'mp' ? [1, 2, 3] : [2, 3, 4]).map((i) => HAND_BASE + i) as [number, number, number]

/**
 * Which way finger flexion turns on screen, seen from each edge of each hand. Right hand, thumb
 * edge toward the camera: the palm faces the picture's left when the fingers point up, so bending
 * toward it turns anticlockwise. The left hand is the mirror image; camera frames aren't mirrored.
 */
const FLEXION_TURN: Record<Side, Record<HandEdge, 1 | -1>> = {
  right: { thumb: -1, little: 1 },
  left: { thumb: 1, little: -1 },
}

/**
 * Finger joint bend seen in the picture, as the goniometer reads it from the side:
 * 180° − the angle at the joint, + toward the palm (flexion), − the other way.
 * Points count as seen at the usual hand score (0.3): a stricter 0.5 was more accurate on still
 * FreiHAND pictures (6° vs 9° median) but left almost no frames to read in shaky clips.
 */
export const fingerBend2D =
  ([a, b, c]: [number, number, number], edge: HandEdge) =>
  (image: Point3D[], side: Side, aspect: number): number => {
    const [pa, pb, pc] = [a, b, c].map((i) => px(image[i], aspect))
    return FLEXION_TURN[side][edge] * turn(minus(pb, pa), minus(pc, pb))
  }

/**
 * Thumb joint bend with the palm toward the camera: + across the palm (flexion). The thumb bends the
 * same way on screen as the hand's line (wrist → middle knuckle) turns toward the little-finger
 * knuckle, so neither the hand nor palm-or-back needs to be known.
 */
export const thumbBend2D =
  ([a, b, c]: [number, number, number]) =>
  (image: Point3D[], _side: Side, aspect: number): number => {
    const p = (i: number) => px(image[i], aspect)
    const way = Math.sign(turn(minus(p(HAND.middleKnuckle), p(HAND.wrist)), minus(p(HAND.littleKnuckle), p(HAND.indexKnuckle))))
    return way === 0 ? NaN : way * turn(minus(p(b), p(a)), minus(p(c), p(b)))
  }
