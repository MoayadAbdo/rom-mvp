import type { Side } from '../body/side'
import type { MovementId } from '../movements/types'
import type { ArmResult } from '../rom/RomSession'
import { latestPerMovement } from './history'
import type { AffectedSide, Measurement, NormalRange, ReadingInput, Session } from './types'

export type SidesChoice = 'both' | Side

/** Arms in measuring order: with both, the side that isn't affected goes first, as a reference. */
export function armOrder(choice: SidesChoice, affected: AffectedSide): Side[] {
  if (choice !== 'both') return [choice]
  return affected === 'left' ? ['right', 'left'] : ['left', 'right']
}

/** One movement's held readings from the measuring screen, ready to save. */
export function readingsFrom(
  results: Record<Side, ArmResult>,
  arms: Side[],
  movement: MovementId,
  normal: NormalRange | null,
  method: ReadingInput['method'],
): ReadingInput[] {
  return arms.map((side) => ({ movement, side, start: results[side].start, end: results[side].end, normal, method }))
}

/** What "Repeat last session" fills in: the same type, joint, movements and sides. */
export function repeatOf(session: Session, measurements: Measurement[]) {
  const own = measurements.filter((m) => m.sessionId === session.id)
  const sides = new Set(own.map((m) => m.side))
  return {
    romType: session.romType,
    joint: session.joint,
    movements: [...new Set(own.map((m) => m.movement))],
    sides: (sides.size === 1 ? [...sides][0] : 'both') as SidesChoice,
  }
}

/** For the patient list: how many movement sides are limited at their latest reading. */
export function limitedNow(measurements: Measurement[]): { limited: number; measured: number } {
  let limited = 0
  let measured = 0
  for (const row of latestPerMovement(measurements)) {
    for (const side of [row.left, row.right]) {
      if (!side) continue
      measured += 1
      if (side.latest.limited) limited += 1
    }
  }
  return { limited, measured }
}
