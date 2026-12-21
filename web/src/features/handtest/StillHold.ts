import type { JointKey } from './handSteps'
import type { StepFrame } from './readStep'

export interface HoldRule {
  /** Joints that must be read. */
  needs: JointKey[]
  /** Kept too when seen well. */
  alsoReads: JointKey[]
  /** The pose counts only when this holds for the readings (e.g. the finger really curled). */
  accept?: (readings: Partial<Record<JointKey, number>>) => boolean
  /** Readings that must stay steady for the long hold instead (a curl bent only at the knuckle). */
  longHold?: (readings: Partial<Record<JointKey, number>>) => boolean
}

export interface HoldUpdate {
  /** 0–1 toward a finished hold. */
  progress: number
  /** Each joint's reading once the hold is done (median over the hold). */
  readings: Partial<Record<JointKey, number>> | null
  /** Joints whose readings only just settled (under 85% of frames near the median): worth a goniometer check. */
  unsure: JointKey[]
  /** The hand is steady, under the long hold. */
  long: boolean
}

/** How long the hand must stay still, and how still. */
const HOLD_MS = 1500
/** Frames that aren't right (the hand turned, not found) pause the hold; this long in a row restarts it. */
const GAP_MS = 500
/** Time to bend further before the reading is taken anyway (so a stiff finger is still measured). */
export const LONG_HOLD_MS = 4500
const OK_SHARE = 0.8
const SEEN_SHARE = 0.7
const ALSO_SHARE = 0.6
/** A reading counts as agreeing when it is this close to the hold's median. */
const NEAR = 8
/**
 * Enough frames must agree for the hold to finish. The hand model's guesses jump on a curled finger
 * (live: PIP 49–112° frame to frame while held still), so all-within-8° never finished; most frames
 * agreeing with the median still holds the joint still, and the jumps don't move the median.
 */
const AGREE = 0.7
/** Below this agreement the reading is kept but marked unsure. */
const SURE = 0.85

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[xs.length >> 1]
const agreement = (xs: number[], m: number) => xs.filter((x) => Math.abs(x - m) <= NEAR).length / xs.length

/**
 * Several joints held still together: done when, over the last 1.5 s, the hand was turned right in
 * most frames and every needed joint was seen and steady (70% of its readings within 8° of the median).
 */
export class StillHold {
  private frames: { t: number; frame: StepFrame }[] = []
  private steadySince: number | null = null
  /** The last frame that was right, and where the bar stood then. */
  private okAt: number | null = null
  private shown = { progress: 0, long: false }

  reset() {
    this.frames = []
    this.steadySince = null
    this.okAt = null
    this.shown = { progress: 0, long: false }
  }

  update(frame: StepFrame, t: number, rule: HoldRule): HoldUpdate {
    this.frames.push({ t, frame })
    this.frames = this.frames.filter((f) => f.t >= t - HOLD_MS)
    if (!frame.ok) {
      // Paused: the bar keeps its place, unless frames have been wrong for the whole gap.
      this.okAt ??= t
      if (t - this.okAt <= GAP_MS) return { progress: this.shown.progress, readings: null, unsure: [], long: this.shown.long }
      return this.restart()
    }
    this.okAt = t
    const steady = this.steadyReadings(rule)
    if (!steady) return this.restart()
    this.steadySince ??= t
    const long = rule.longHold?.(steady.readings) ?? false
    const progress = Math.min(1, (t - this.steadySince) / (long ? LONG_HOLD_MS : HOLD_MS))
    this.shown = { progress, long }
    return progress >= 1 ? { progress, ...steady, long } : { progress, readings: null, unsure: [], long }
  }

  private restart(): HoldUpdate {
    this.steadySince = null
    this.shown = { progress: 0, long: false }
    return { progress: 0, readings: null, unsure: [], long: false }
  }

  /** The window's readings (and the unsure ones) if it is steady enough, else null. */
  private steadyReadings(rule: HoldRule): { readings: Partial<Record<JointKey, number>>; unsure: JointKey[] } | null {
    const n = this.frames.length
    if (n < 5 || this.frames.filter((f) => f.frame.ok).length < OK_SHARE * n) return null
    const values = (key: JointKey) => this.frames.map((f) => f.frame.angles[key]).filter((v): v is number => v !== undefined)
    const readings: Partial<Record<JointKey, number>> = {}
    const unsure: JointKey[] = []
    const take = (key: JointKey, least: number) => {
      const xs = values(key)
      if (xs.length < least * n) return false
      const m = median(xs)
      const agree = agreement(xs, m)
      if (agree < AGREE) return false
      readings[key] = m
      if (agree < SURE) unsure.push(key)
      return true
    }
    for (const key of rule.needs) if (!take(key, SEEN_SHARE)) return null
    for (const key of rule.alsoReads) take(key, ALSO_SHARE)
    return !rule.accept || rule.accept(readings) ? { readings, unsure } : null
  }
}
