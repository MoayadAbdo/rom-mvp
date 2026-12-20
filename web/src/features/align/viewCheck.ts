import type { Point3D } from '../../geometry/types'
import type { Side } from '../body/side'
import { FACE_CAMERA, MAX_SIDE_RATIO, MIN_FRONT_RATIO, shoulderRatio, TURN_SIDEWAYS } from '../body/view'
import type { MovementSpec } from '../movements/types'
import { sideTurn, turnWay, unknownTurn, type Unknown } from './turnEstimate'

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
  notSeen: 'Stand so the camera sees your shoulder and hip clearly',
  tooSmall: 'Move closer to the camera',
}
const UNKNOWN_FIX: Record<Unknown, string> = { 'not-seen': ALIGN_FIXES.notSeen, 'too-small': ALIGN_FIXES.tooSmall }

/** Beyond this turn a side view has become a front (or back) view: just ask to turn sideways. */
const FACING_DEG = 45

/**
 * The camera-view check: side-on (ratio ≤ 0.35) or facing (≥ 0.55); null for movements without one.
 * A trunk that can't be judged (not seen, or too small in the real video) is never ok.
 */
export function viewCheck(image: Point3D[] | null, spec: MovementSpec, side: Side, aspect: number, pixelsTall: number | null = null): ViewVerdict | null {
  if (spec.view !== 'side' && spec.view !== 'front') return null
  const label = spec.view === 'side' ? SIDE_LABEL : FRONT_LABEL
  const unknown = unknownTurn(image, spec.view, side, aspect, pixelsTall)
  if (unknown || !image) return { ok: false, label, fix: UNKNOWN_FIX[unknown ?? 'not-seen'] }
  if (spec.view === 'side') return { ok: shoulderRatio(image, aspect) <= MAX_SIDE_RATIO, label, fix: sideFix(image, side, aspect) }
  return { ok: shoulderRatio(image, aspect) >= MIN_FRONT_RATIO, label, fix: FACE_CAMERA }
}

/** Which way to turn to be side-on, when the face shows it (right on 99–100% of refused Panoptic frames). */
function sideFix(image: Point3D[], side: Side, aspect: number): string {
  if (sideTurn(image, aspect) > FACING_DEG) return TURN_SIDEWAYS
  const way = turnWay(image, side, aspect)
  if (way === 'chest') return ALIGN_FIXES.chestAway
  return way === 'back' ? ALIGN_FIXES.chestToward : TURN_SIDEWAYS
}
