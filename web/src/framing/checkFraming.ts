import { MIN_VISIBILITY } from '../thresholds'
import type { Point3D } from '../geometry/types'

export interface FramingRule {
  /** Landmark numbers that must be seen and inside the picture. */
  required: number[]
  /** Two landmarks whose distance tells how far the person is. */
  sizeRef: [number, number]
  /** Allowed size of sizeRef, as a fraction of the picture height. */
  minSize: number
  maxSize: number
  /** Keep-out border, as a fraction of the picture. */
  margin: number
  /** A lower score limit for some landmarks, by landmark number; the rest use MIN_VISIBILITY. */
  lowerLimits?: Partial<Record<number, number>>
}

export const FRAMING_MESSAGES = {
  noPerson: 'No person found',
  hidden: 'Show your whole arm and hip',
  edge: 'Part of your arm is at the edge of the picture',
  closer: 'Move closer',
  back: 'Move back',
} as const

const isInside = (p: Point3D, margin: number) =>
  p.x > margin && p.x < 1 - margin && p.y > margin && p.y < 1 - margin

/** Returns what to fix. Empty list = position is good. */
export function checkFraming(
  image: Point3D[] | null,
  rule: FramingRule,
  aspect: number,
): string[] {
  if (!image) return [FRAMING_MESSAGES.noPerson]

  const points = rule.required.map((i) => image[i])
  const limit = (i: number) => rule.lowerLimits?.[i] ?? MIN_VISIBILITY
  if (rule.required.some((i) => !image[i] || image[i].visibility < limit(i))) {
    return [FRAMING_MESSAGES.hidden]
  }
  if (points.some((p) => !isInside(p, rule.margin))) {
    return [FRAMING_MESSAGES.edge]
  }

  const [a, b] = rule.sizeRef.map((i) => image[i])
  const size = Math.hypot((a.x - b.x) * aspect, a.y - b.y)
  if (size < rule.minSize) return [FRAMING_MESSAGES.closer]
  if (size > rule.maxSize) return [FRAMING_MESSAGES.back]
  return []
}
