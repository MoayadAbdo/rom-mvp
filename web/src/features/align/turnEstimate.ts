import type { Point3D } from '../../geometry/types'
import { MIN_VISIBILITY } from '../../thresholds'
import { facingSign } from '../body/nearSide'
import type { Side } from '../body/side'
import { shoulderRatio } from '../body/view'

/**
 * Shoulder width ÷ torso of someone facing the camera, as RTMPose-m sees it: 0.63 is the middle of
 * the 10 CMU Panoptic people (0.60–0.66 each; their 3D joints give 0.58–0.65).
 */
export const TYPICAL_FACING_RATIO = 0.63
/**
 * Under this torso length in pixels the ratio is noise (Panoptic dev people: median ratio error
 * 0.37 under 100 px, 0.12 at 100–150 px, 0.04–0.06 above). 150 px would refuse a person framed
 * at the distance check's smallest size on a 480-line camera, so the bar sits at 100 px.
 */
export const MIN_TORSO_PX = 100

const SHOULDER = { left: 11, right: 12 } as const
const HIP = { left: 23, right: 24 } as const
const OTHER = { left: 'right', right: 'left' } as const
const degrees = (rad: number) => (rad * 180) / Math.PI

/** Why the turn can't be told: trunk points not seen, or the trunk too few pixels tall. */
export type Unknown = 'not-seen' | 'too-small'
/** Side views: which side of the trunk is turned toward the camera. */
export type TurnWay = 'chest' | 'back'

const seen = (p: Point3D | undefined) => !!p && p.visibility >= MIN_VISIBILITY

/**
 * Why the turn can't be judged on this frame, or null when it can. Side views need the near shoulder
 * and hip seen (the far ones are hidden by nature); front views need all four. `pixelsTall`: the
 * video's real height, when known.
 */
export function unknownTurn(image: Point3D[] | null, view: 'side' | 'front', side: Side, aspect: number, pixelsTall: number | null = null): Unknown | null {
  if (!image) return 'not-seen'
  const needed = view === 'side' ? [SHOULDER[side], HIP[side]] : [11, 12, 23, 24]
  if (!needed.every((i) => seen(image[i]))) return 'not-seen'
  const [ls, rs, lh, rh] = [11, 12, 23, 24].map((i) => image[i])
  const torso = Math.hypot(((ls.x + rs.x - lh.x - rh.x) / 2) * aspect, (ls.y + rs.y - lh.y - rh.y) / 2)
  return pixelsTall && torso * pixelsTall < MIN_TORSO_PX ? 'too-small' : null
}

/** How far the trunk is turned from side-on, for the typical person: asin(ratio ÷ facing ratio). */
export const sideTurn = (image: Point3D[], aspect: number) =>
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
