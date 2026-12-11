import type { LimitStatus } from './limitation'
import type { Sheet, SheetGroup, SheetRow } from './patientSheet'
import type { Measurement, NormalRange } from './types'
import type { MovementId } from '../movements/types'
import type { BodyJoint } from './bodyJoints'

/** One movement on the simple patient page: today's number, normal, the change since the last visit, the word. */
export interface SimpleRow {
  movement: MovementId
  joint: BodyJoint
  normal: NormalRange | null
  /** The newest reading on the sheet's side, or null when it was never measured. */
  latest: Measurement | null
  /** Degrees gained (+) or lost (–) since the visit before; null at the first visit. */
  change: number | null
  status: LimitStatus
}

/** A joint's movements as simple rows, in the sheet's order. */
export function simpleRows(group: SheetGroup): SimpleRow[] {
  return group.rows.map((row) => {
    const newest = row.history[row.history.length - 1] ?? null
    return { movement: row.movement, joint: row.joint, normal: row.normal, latest: newest?.reading ?? null, change: newest?.change ?? null, status: row.status }
  })
}

/** How far a row's newest end reading is short of normal; 0 when it isn't, or there is no normal. */
const shortOf = (row: SheetRow) => {
  const end = row.history[row.history.length - 1]?.reading.end
  return row.normal && end != null ? Math.max(0, row.normal.end - end) : 0
}

/**
 * The movement the chart shows first: the limited one furthest from normal, then the one with the most
 * visits. Pass a joint to choose within it. Null when nothing was measured.
 */
export function chartMovement(sheet: Sheet, joint?: BodyJoint): MovementId | null {
  const rows = sheet.groups
    .filter((g) => !joint || g.joint === joint)
    .flatMap((g) => g.rows)
    .filter((r) => r.history.length > 0)
  const best = [...rows].sort(
    (a, b) => Number(b.status === 'limited') - Number(a.status === 'limited') || shortOf(b) - shortOf(a) || b.history.length - a.history.length,
  )[0]
  return best?.movement ?? null
}

/** The measured row for a movement, if it is on the sheet. */
export const chartRow = (sheet: Sheet, movement: MovementId | null): SheetRow | null =>
  (movement && sheet.groups.flatMap((g) => g.rows).find((r) => r.movement === movement && r.history.length > 0)) || null

export interface LastVisitSummary {
  limited: number
  measured: number
  /** Movements with a visit before their newest, and how many gained range since it. */
  compared: number
  better: number
}

/** The one plain line under the name: limited now, and better than at the last visit. */
export function lastVisitSummary(sheet: Sheet): LastVisitSummary {
  const rows = sheet.groups.flatMap(simpleRows).filter((r) => r.latest)
  const compared = rows.filter((r) => r.change !== null)
  return {
    limited: rows.filter((r) => r.status === 'limited').length,
    measured: rows.length,
    compared: compared.length,
    better: compared.filter((r) => (r.change ?? 0) > 0).length,
  }
}
