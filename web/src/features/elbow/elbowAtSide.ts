import type { Point3D } from '../../geometry/types'
import type { Side } from '../body/side'
import type { SessionState } from '../rom/RomSession'
import { shoulderFlexion2D } from '../shoulder/shoulderPlanes'

/**
 * The upper arm this far from its own start, forward or back, has left the side. The start is each
 * arm's own: some people hang it 21–36° forward. Still arms read at most 16° off their start.
 */
export const LEAVES_SIDE = 30
/** Once it has left, it counts as back only under this, so a reading near the line doesn't flicker. */
export const BACK_AT_SIDE = 25

/** The arm's start hold: running, finished (its reading taken), or neither. */
export type StartHold = 'holding' | 'done' | null

export function startHoldOf(session: SessionState, side: Side): StartHold {
  if (session.results[side].start !== null) return 'done'
  const step = session.phase === 'step' ? session.steps[session.stepIndex] : undefined
  return step?.pose === 'start' && step.arm === side && session.holdProgress > 0 ? 'holding' : null
}

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]

/**
 * Elbow flexion: is the elbow still at the side? Each arm's reference is the median upper-arm angle
 * (shoulderFlexion2D) over its start hold. Passes whenever it can't be told: no reference yet, or the
 * facing unknown.
 */
export class ElbowAtSide {
  private held: Record<Side, number[]> = { left: [], right: [] }
  private reference: Record<Side, number | null> = { left: null, right: null }
  private away: Record<Side, boolean> = { left: false, right: false }

  /** Feeds a frame (null = the arm not seen) and says whether the elbow is at the side. */
  update(image: Point3D[] | null, side: Side, aspect: number, start: StartHold): boolean {
    const upperArm = image ? shoulderFlexion2D(image, side, aspect) : NaN
    if (start !== 'done') {
      // Before the start reading (or in a new session) there is no reference; a restarted hold starts over.
      this.reference[side] = null
      this.away[side] = false
      if (start === null) this.held[side] = []
      else if (Number.isFinite(upperArm)) this.held[side].push(upperArm)
      return true
    }
    if (this.reference[side] === null && this.held[side].length > 0) {
      this.reference[side] = median(this.held[side])
      this.held[side] = []
    }
    const reference = this.reference[side]
    if (reference === null || !Number.isFinite(upperArm)) return true
    const off = Math.abs(upperArm - reference)
    this.away[side] = off >= (this.away[side] ? BACK_AT_SIDE : LEAVES_SIDE)
    return !this.away[side]
  }

  reset() {
    this.held = { left: [], right: [] }
    this.reference = { left: null, right: null }
    this.away = { left: false, right: false }
  }
}
