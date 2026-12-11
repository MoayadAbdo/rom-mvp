import type { Side } from '../body/side'
import { MOVEMENT_ORDER } from '../movements/catalog'
import type { MovementId } from '../movements/types'
import type { Measurement } from './types'

/** One movement and side of a session, next to the same reading the time before. */
export interface Change {
  movement: MovementId
  side: Side
  now: Measurement
  /** The latest earlier reading of the same movement, type and side; null the first time. */
  before: Measurement | null
  /** End reading now minus before, in degrees; null without both. */
  delta: number | null
}

/** What changed since last time, for each reading in `session` (one of `all`), in the form's order. */
export function changesSince(session: Measurement[], all: Measurement[]): Change[] {
  return [...session]
    .filter((m) => m.end !== null || m.start !== null)
    .sort((a, b) => MOVEMENT_ORDER.indexOf(a.movement) - MOVEMENT_ORDER.indexOf(b.movement) || a.side.localeCompare(b.side))
    .map((now) => {
      const before =
        all
          .filter(
            (m) =>
              m.movement === now.movement &&
              m.side === now.side &&
              m.romType === now.romType &&
              m.sessionId !== now.sessionId &&
              m.takenAt < now.takenAt &&
              m.end !== null,
          )
          .sort((a, b) => a.takenAt.localeCompare(b.takenAt))
          .pop() ?? null
      const delta = before?.end != null && now.end !== null ? now.end - before.end : null
      return { movement: now.movement, side: now.side, now, before, delta }
    })
}

/** The headline in words: what became normal or limited, and how many are limited now and before. */
export function changeHeadline(changes: Change[]) {
  const compared = changes.filter((c) => c.before)
  return {
    nowNormal: compared.filter((c) => c.before!.limited === true && c.now.limited === false),
    nowLimited: compared.filter((c) => c.before!.limited === false && c.now.limited === true),
    limited: changes.filter((c) => c.now.limited === true).length,
    total: changes.length,
    /** Limited last time, among the same movements; null when none were measured before. */
    limitedBefore: compared.length === changes.length && compared.length > 0 ? compared.filter((c) => c.before!.limited === true).length : null,
  }
}
