import type { NormalRange } from './types'

/** One visit on the progress chart. */
export interface ProgressPoint {
  /** Local day, yyyy-mm-dd. */
  day: string
  end: number
}

/** What the chart says in words: the gain since the first visit and how far is left to normal. */
export interface ProgressNumbers {
  /** Degrees gained (+) or lost (–) at the end since the first visit; null with one visit. */
  since: number | null
  firstDay: string | null
  /** Degrees still to the normal end (0 or less = reached); null without a normal value. */
  toNormal: number | null
}

/** Numbers in whole degrees, as the chart shows them. */
export function progressNumbers(points: ProgressPoint[], normal: NormalRange | null): ProgressNumbers {
  const first = points[0]
  const last = points[points.length - 1]
  if (!last) return { since: null, firstDay: null, toNormal: null }
  const r = Math.round
  return {
    since: points.length > 1 ? r(last.end) - r(first.end) : null,
    firstDay: points.length > 1 ? first.day : null,
    toNormal: normal ? r(normal.end) - r(last.end) : null,
  }
}

export interface DegreeAxis {
  min: number
  max: number
  ticks: number[]
}

const STEPS = [10, 20, 30, 40, 60]

/** A degree axis with round ticks (at most 5 steps) that holds every value with a little room above. */
export function degreeAxis(values: number[]): DegreeAxis {
  const high = Math.max(10, ...values) * 1.05
  const low = Math.min(0, ...values)
  const step = STEPS.find((s) => Math.ceil(high / s) - Math.floor(low / s) <= 5) ?? 90
  const min = Math.floor(low / step) * step
  const max = Math.ceil(high / step) * step
  const ticks: number[] = []
  for (let v = min; v <= max; v += step) ticks.push(v)
  return { min, max, ticks }
}

/** Days as numbers on a time axis (so the gaps between visits are true to time). */
export const dayNumber = (day: string) => Date.parse(`${day}T12:00:00Z`) / 86_400_000

/**
 * Which labels to show so none touch: the newest always, then going back each one at least
 * `gap` away from the last one kept. `xs` are in the order of the points (oldest first).
 */
export function spacedLabels(xs: number[], gap: number): boolean[] {
  const keep = xs.map(() => false)
  let lastKept: number | null = null
  for (let i = xs.length - 1; i >= 0; i--) {
    if (lastKept === null || Math.abs(lastKept - xs[i]) >= gap) {
      keep[i] = true
      lastKept = xs[i]
    }
  }
  return keep
}
