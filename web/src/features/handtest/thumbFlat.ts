import type { Point3D } from '../../geometry/types'
import { HAND_BASE } from '../wrist/handIndex'

/** The thumb's three bones, as hand point pairs: first bone, then the two that bend at MP and IP. */
const BONES: [number, number][] = [
  [1, 2],
  [2, 3],
  [3, 4],
]
const WRIST = 0
const MIDDLE_KNUCKLE = 9

/**
 * A thumb bone looking shorter than this share of its straight length points at the camera, and its
 * bend reads wrong. FreiHAND, thumb joints bent 20°+, the app's reading: shortest bone under half its
 * length 18.3° off, 0.5–0.7 13.8°, longer 12°. Live, the tip folded toward the camera read IP 129°.
 */
const SHORTEST = 0.65

/** Each thumb bone's length in the picture, over the hand's (wrist → middle knuckle). */
export function thumbBones(image: Point3D[], aspect: number): number[] | null {
  const at = (i: number) => image[HAND_BASE + i]
  const length = (a: number, b: number) => Math.hypot((at(b).x - at(a).x) * aspect, at(b).y - at(a).y)
  const hand = length(WRIST, MIDDLE_KNUCKLE)
  if (!(hand > 0)) return null
  return BONES.map(([a, b]) => length(a, b) / hand)
}

/** Does a thumb bone point at the camera, against how long the bones looked with the thumb straight? */
export const thumbTowardCamera = (bones: number[], straight: number[]) => bones.some((b, i) => b < SHORTEST * straight[i])

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[xs.length >> 1]

/** Each bone's median length over the frames of a hold. */
export const medianBones = (frames: number[][]): number[] | null => (frames.length ? BONES.map((_, i) => median(frames.map((f) => f[i]))) : null)
