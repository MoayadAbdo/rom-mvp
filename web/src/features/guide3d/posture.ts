import type { Side } from '../body/side'
import { type ArmAngles, type ArmPose, DOWN, FORWARD, HANGING, lateral, medial } from './armPose'
import type { Posture } from './setups'
import { add, angleBetween, normalize, scale } from './vec'

/** Where the arm that isn't measured rests: by the side, on the table, or on the lap. */
export function restingArm(posture: Posture, side: Side): ArmAngles {
  if (posture === 'stand') return { ...HANGING, toward: lateral(side), raise: 6, elbow: 10 }
  if (posture === 'sit-upright') {
    // forearm flat on the table, pointing a little inward, palm down
    return { ...HANGING, toward: normalize(add(FORWARD, scale(medial(side), 0.15))), raise: 30, elbow: 60, forearm: -88 }
  }
  // on the lap (beside a table, or just seated)
  return { ...HANGING, toward: FORWARD, raise: 5, elbow: 52, forearm: -80, wristBend: -25 }
}

/** Leaning forward from the waist, in degrees: upright wrist tests lean on the elbow. */
export const LEAN: Record<Posture, number> = { stand: 0, 'sit-upright': 19, 'sit-table': 0, sit: 0 }

/** The shoulder girdle lifts as the arm goes above shoulder height, up to 18° at full elevation. */
export function shrugFor(pose: ArmPose): number {
  const t = Math.max(0, Math.min(1, (angleBetween(pose.upperArm.dir, DOWN) - 90) / 90))
  return 18 * t * t * (3 - 2 * t)
}
