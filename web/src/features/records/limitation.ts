import type { NormalRange } from './types'

/**
 * Shortfalls up to this many degrees are not flagged: the camera's target is to stay within 9° of a
 * goniometer, so a smaller gap could be measuring error rather than a real limitation.
 */
export const LIMIT_MARGIN = 10

export type LimitStatus = 'limited' | 'normal' | 'unknown'

export interface LimitCheck {
  status: LimitStatus
  /** Degrees the end reading falls short of the normal end (positive = short). */
  endShort: number | null
  /** Degrees the start reading stops short of the normal start, e.g. an elbow that can't fully straighten. */
  startShort: number | null
}

interface Reading {
  start: number | null
  end: number | null
}

/** The app's suggested flag for one movement on one side. The therapist can change it. */
export function checkLimit(reading: Reading, normal: NormalRange | null, margin = LIMIT_MARGIN): LimitCheck {
  if (!normal) return { status: 'unknown', endShort: null, startShort: null }
  const endShort = reading.end === null ? null : normal.end - reading.end
  const startShort = reading.start === null ? null : reading.start - normal.start
  const limited = (endShort ?? 0) > margin || (startShort ?? 0) > (normal.startTolerance ?? margin)
  const status: LimitStatus = limited ? 'limited' : reading.end === null ? 'unknown' : 'normal'
  return { status, endShort, startShort }
}

/** The stored flag: true = limited, false = within normal, null = can't tell. */
export function suggestedFlag(reading: Reading, normal: NormalRange | null): boolean | null {
  const { status } = checkLimit(reading, normal)
  return status === 'unknown' ? null : status === 'limited'
}

/** How far each reading is from the other side's. Positive = the right side moves further. */
export function sideGap(left: Reading | null, right: Reading | null, margin = LIMIT_MARGIN) {
  if (left?.end == null || right?.end == null) return null
  const gap = right.end - left.end
  return { gap, notable: Math.abs(gap) > margin }
}
