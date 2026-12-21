import type { Measurement, Session } from './types'

/**
 * A joint measured again in the same visit keeps both sessions; the earlier ones are "earlier tries".
 * Summaries use only the newest; the visit's details show both. Older records have no visit, so
 * none of their sessions is an earlier try.
 */
export function earlierTries(sessions: Session[]): Set<string> {
  const newest = new Map<string, Session>()
  for (const s of sessions) {
    if (!s.visit) continue
    const key = `${s.visit.id} ${s.joint}`
    const seen = newest.get(key)
    if (!seen || s.takenAt > seen.takenAt) newest.set(key, s)
  }
  return new Set(sessions.filter((s) => s.visit && newest.get(`${s.visit.id} ${s.joint}`) !== s).map((s) => s.id))
}

/** The sessions summaries count: earlier tries left out. */
export const currentSessions = (sessions: Session[]): Session[] => {
  const earlier = earlierTries(sessions)
  return sessions.filter((s) => !earlier.has(s.id))
}

/** The readings summaries use: an earlier try's are left out. */
export function currentReadings(sessions: Session[], measurements: Measurement[]): Measurement[] {
  const earlier = earlierTries(sessions)
  return earlier.size === 0 ? measurements : measurements.filter((m) => !earlier.has(m.sessionId))
}
