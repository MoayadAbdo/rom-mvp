import type { Point3D } from '../../geometry/types'
import type { Side } from '../body/side'
import { FACE_CAMERA, MAX_SIDE_RATIO, MIN_FRONT_RATIO, shoulderRatio, TURN_SIDEWAYS } from '../body/view'
import type { MovementSpec } from '../movements/types'
import { sideTurn, turnWay } from './turnEstimate'

/** The camera-view line in the position checklist. */
export interface ViewVerdict {
  ok: boolean
  label: string
  fix: string
}

export const SIDE_LABEL = 'Standing side-on'
export const FRONT_LABEL = 'Facing the camera'

export const ALIGN_FIXES = {
  chestAway: 'Turn your chest a little away from the camera',
  chestToward: 'Turn your chest a little toward the camera',
}

/** Beyond this turn a side view has become a front (or back) view: just ask to turn sideways. */
const FACING_DEG = 45

/** The camera-view check: side-on (ratio ≤ 0.35) or facing (≥ 0.55); null for movements without one. */
export function viewCheck(image: Point3D[] | null, spec: MovementSpec, side: Side, aspect: number): ViewVerdict | null {
  if (spec.view === 'side') return { ok: shoulderRatio(image, aspect) <= MAX_SIDE_RATIO, label: SIDE_LABEL, fix: sideFix(image, side, aspect) }
  if (spec.view === 'front') return { ok: shoulderRatio(image, aspect) >= MIN_FRONT_RATIO, label: FRONT_LABEL, fix: FACE_CAMERA }
  return null
}

/** Which way to turn to be side-on, when the face shows it (right on 99–100% of refused Panoptic frames). */
function sideFix(image: Point3D[] | null, side: Side, aspect: number): string {
  if (!image || sideTurn(image, aspect) > FACING_DEG) return TURN_SIDEWAYS
  const way = turnWay(image, side, aspect)
  if (way === 'chest') return ALIGN_FIXES.chestAway
  return way === 'back' ? ALIGN_FIXES.chestToward : TURN_SIDEWAYS
}
