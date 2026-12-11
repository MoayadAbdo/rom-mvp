import { MOVEMENT_ORDER } from '../movements/catalog'
import { JOINTS, jointOf, type JointId } from '../movements/joints'
import type { MovementId } from '../movements/types'
import { dayOf } from './patientSheet'
import type { SidesChoice } from './sessionPlan'
import type { Measurement, RomType, Session } from './types'

/*
 * A visit: everything measured for a patient on one day. Each joint is saved as its own session,
 * so a visit is the sessions that share a (local) calendar day.
 */
export { dayOf }

const oldestFirst = (a: Session, b: Session) => a.takenAt.localeCompare(b.takenAt)

/** The sessions on the same day as this one, oldest first (this one included). */
export function visitOf(sessions: Session[], session: Session): Session[] {
  const day = dayOf(session.takenAt)
  return sessions.filter((s) => dayOf(s.takenAt) === day).sort(oldestFirst)
}

/** The sessions of the newest visit, oldest first; empty without sessions. */
export function lastVisit(sessions: Session[]): Session[] {
  const newest = [...sessions].sort(oldestFirst).pop()
  return newest ? visitOf(sessions, newest) : []
}

/** What a new visit is set to: type, movements (recording form order) and sides. */
export interface VisitChoice {
  romType: RomType
  movements: MovementId[]
  sides: SidesChoice
}

/** "Repeat last visit": the newest visit's type, all its movements, and its sides. */
export function repeatVisit(sessions: Session[], measurements: Measurement[]): VisitChoice | null {
  const visit = lastVisit(sessions)
  if (visit.length === 0) return null
  const ids = new Set(visit.map((s) => s.id))
  const own = measurements.filter((m) => ids.has(m.sessionId))
  const sides = new Set(own.map((m) => m.side))
  return {
    romType: visit[visit.length - 1].romType,
    movements: inFormOrder(own.map((m) => m.movement)),
    sides: sides.size === 1 ? [...sides][0] : 'both',
  }
}

/** Movements without repeats, in the recording form's order. */
export function inFormOrder(movements: MovementId[]): MovementId[] {
  return [...new Set(movements)].sort((a, b) => MOVEMENT_ORDER.indexOf(a) - MOVEMENT_ORDER.indexOf(b))
}

/** A visit's movements split by joint, in the form's order: each joint is measured, and saved, on its own. */
export function jointsOf(movements: MovementId[]): { joint: JointId; movements: MovementId[] }[] {
  const picked = inFormOrder(movements)
  return JOINTS.map((j) => ({ joint: j.id, movements: picked.filter((m) => jointOf(m)?.id === j.id) })).filter(
    (g) => g.movements.length > 0,
  )
}

