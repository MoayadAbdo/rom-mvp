import type { FramingRule } from '../../framing/checkFraming'
import type { Point3D } from '../../geometry/types'
import type { Side } from './elbowAngle'
import { elbowChecks, failing } from './elbowChecks'

// Pose landmark numbers: shoulder, elbow, wrist, hip.
const POINTS = {
  left: { shoulder: 11, elbow: 13, wrist: 15, hip: 23 },
  right: { shoulder: 12, elbow: 14, wrist: 16, hip: 24 },
} as const

/**
 * Shoulder width / torso length on screen. About 0.75 facing the camera, near 0 side-on.
 * 0.35 ≈ within 25° of a true side view, where the bend shows at its real size.
 */
export const MAX_SHOULDER_RATIO = 0.35

export const TURN_SIDEWAYS = 'Turn sideways so the camera sees the arm from the side'

// Shoulder-to-hip should fill about a quarter to 60% of the picture height.
export function elbowFramingRule(side: Side): FramingRule {
  const { shoulder, elbow, wrist, hip } = POINTS[side]
  return {
    required: [shoulder, elbow, wrist, hip],
    sizeRef: [shoulder, hip],
    minSize: 0.25,
    maxSize: 0.6,
    margin: 0.02,
  }
}

export function shoulderRatio(image: Point3D[] | null, aspect: number): number {
  if (!image) return Infinity
  const [ls, rs, lh, rh] = [11, 12, 23, 24].map((i) => image[i])
  const width = Math.abs(ls.x - rs.x) * aspect
  const torso = Math.hypot(((ls.x + rs.x - lh.x - rh.x) / 2) * aspect, (ls.y + rs.y - lh.y - rh.y) / 2)
  return torso > 0 ? width / torso : Infinity
}

/** Position problems as messages, most basic first. Empty = good. */
export function elbowIssues(image: Point3D[] | null, side: Side, aspect: number): string[] {
  const fixes = failing(elbowChecks(image, side, aspect))
  // Without a person, the other checks can't be judged yet.
  return image ? [...new Set(fixes)] : fixes.slice(0, 1)
}
