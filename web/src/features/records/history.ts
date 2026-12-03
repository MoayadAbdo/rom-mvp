import type { Side } from '../body/side'
import { MOVEMENT_ORDER } from '../movements/catalog'
import type { MovementId } from '../movements/types'
import type { Measurement, RomType } from './types'

/** A side's newest reading of a movement, and the one before it. */
export interface SideHistory {
  latest: Measurement
  previous: Measurement | null
}

/** One row of the patient's overview: a movement of one ROM type, both sides. */
export interface MovementRow {
  movement: MovementId
  romType: RomType
  left: SideHistory | null
  right: SideHistory | null
}

const byTime = (a: Measurement, b: Measurement) => a.takenAt.localeCompare(b.takenAt)

/** Readings with an end value, oldest first, for one movement, ROM type and side. */
export function series(all: Measurement[], movement: MovementId, romType: RomType, side: Side): Measurement[] {
  return all
    .filter((m) => m.movement === movement && m.romType === romType && m.side === side && m.end !== null)
    .sort(byTime)
}

function sideHistory(all: Measurement[], movement: MovementId, romType: RomType, side: Side): SideHistory | null {
  const points = series(all, movement, romType, side)
  if (points.length === 0) return null
  return { latest: points[points.length - 1], previous: points[points.length - 2] ?? null }
}

/** Latest reading per movement and side, in the recording form's order. */
export function latestPerMovement(all: Measurement[], romType?: RomType): MovementRow[] {
  const keys = new Map<string, { movement: MovementId; romType: RomType }>()
  for (const m of all) {
    if (romType && m.romType !== romType) continue
    keys.set(`${m.movement}|${m.romType}`, { movement: m.movement, romType: m.romType })
  }
  return [...keys.values()]
    .map(({ movement, romType: type }) => ({
      movement,
      romType: type,
      left: sideHistory(all, movement, type, 'left'),
      right: sideHistory(all, movement, type, 'right'),
    }))
    .filter((row) => row.left || row.right)
    .sort((a, b) => MOVEMENT_ORDER.indexOf(a.movement) - MOVEMENT_ORDER.indexOf(b.movement) || a.romType.localeCompare(b.romType))
}

/** Change in the end reading since the previous time; null if there's no earlier reading. */
export function changeSince(history: SideHistory | null): number | null {
  if (!history?.previous || history.latest.end === null || history.previous.end === null) return null
  return history.latest.end - history.previous.end
}

/** ROM types this patient has readings for, in the usual order. */
export function romTypesUsed(all: Measurement[]): RomType[] {
  const used = new Set(all.map((m) => m.romType))
  return (['AROM', 'PROM', 'AAROM'] as RomType[]).filter((t) => used.has(t))
}

/** A session's readings as rows: one per movement, left and right side by side. */
export function sessionRows(measurements: Measurement[]): { movement: MovementId; left: Measurement | null; right: Measurement | null }[] {
  const movements = [...new Set(measurements.map((m) => m.movement))].sort(
    (a, b) => MOVEMENT_ORDER.indexOf(a) - MOVEMENT_ORDER.indexOf(b),
  )
  const last = (movement: MovementId, side: Side) =>
    measurements.filter((m) => m.movement === movement && m.side === side).sort(byTime).pop() ?? null
  return movements.map((movement) => ({ movement, left: last(movement, 'left'), right: last(movement, 'right') }))
}
