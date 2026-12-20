import type { Point3D } from '../../geometry/types'
import { facingSign } from '../body/nearSide'
import type { Side } from '../body/side'
import { shoulderRatio } from '../body/view'

/**
 * Shoulder width ÷ torso of someone facing the camera, as RTMPose-m sees it: 0.63 is the middle of
 * the 10 CMU Panoptic people (0.60–0.66 each; their 3D joints give 0.58–0.65).
 */
export const TYPICAL_FACING_RATIO = 0.63

const SHOULDER = { left: 11, right: 12 } as const
const OTHER = { left: 'right', right: 'left' } as const
const degrees = (rad: number) => (rad * 180) / Math.PI

/** Side views: which side of the trunk is turned toward the camera. */
export type TurnWay = 'chest' | 'back'

/** How far the trunk is turned from side-on, for the typical person: asin(ratio ÷ facing ratio). */
export const sideTurn = (image: Point3D[] | null, aspect: number) =>
  degrees(Math.asin(Math.min(1, shoulderRatio(image, aspect) / TYPICAL_FACING_RATIO)))

/**
 * Side views: the far shoulder shows on the side the person faces when the chest is turned toward
 * the camera, and behind them when the back is. Right 97–100% of the time on Panoptic once the turn
 * is 5° or more.
 */
export function turnWay(image: Point3D[], side: Side, aspect: number): TurnWay | null {
  const facing = facingSign(image, aspect)
  if (facing === null) return null
  const gap = (image[SHOULDER[OTHER[side]]].x - image[SHOULDER[side]].x) * facing
  return gap === 0 ? null : gap > 0 ? 'chest' : 'back'
}
