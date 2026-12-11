import { otherSide, type Side } from '../body/side'
import { MOVEMENT_ORDER } from '../movements/catalog'
import { jointOf } from '../movements/joints'
import type { MovementId } from '../movements/types'
import { BODY_JOINTS, bodyJointOf, type BodyJoint, type BodyPoint, type JointStatus } from './bodyJoints'
import { checkLimit, type LimitStatus } from './limitation'
import type { AffectedSide, Measurement, NormalRange, RomType } from './types'

/** One reading in the sheet, and how much the range changed since the visit before. */
export interface SheetCell {
  reading: Measurement
  /** Degrees of range gained (+) or lost (–) since the previous visit; null at the first one. */
  change: number | null
}

/** One movement: its visits on the sheet's side and the other side's latest reading. */
export interface SheetRow {
  movement: MovementId
  joint: BodyJoint
  normal: NormalRange | null
  /** Every visit on the sheet's side, oldest first (the last reading of each day). */
  history: SheetCell[]
  /** The other side's newest reading, to compare with. */
  reference: Measurement | null
  /** From the newest reading's flag, which the therapist may have changed. */
  status: LimitStatus
}

export interface SheetGroup {
  joint: BodyJoint
  rows: SheetRow[]
}

/** The record sheet for one ROM type: movements grouped by joint, visits of one side as columns. */
export interface Sheet {
  side: Side
  other: Side
  /** Visit days (yyyy-mm-dd, local time) with a reading on the sheet's side, oldest first. */
  visits: string[]
  groups: SheetGroup[]
}

const pad = (n: number) => String(n).padStart(2, '0')

/** The local day of a time, as yyyy-mm-dd, so readings taken the same day share a column. */
export function dayOf(iso: string): string {
  const d = new Date(iso)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** The body joint a movement is shown at. */
export function bodyJointOfMovement(movement: MovementId): BodyJoint {
  const joint = jointOf(movement)
  return joint ? bodyJointOf(joint.id) : 'hand'
}

/**
 * Change in range between two readings, in whole degrees as shown: the whole arc when both starts
 * were measured (an elbow that straightens more counts too), otherwise the end alone.
 */
export function rangeChange(before: Measurement, after: Measurement): number | null {
  if (before.end === null || after.end === null) return null
  const r = Math.round
  if (before.start !== null && after.start !== null) return r(after.end) - r(after.start) - (r(before.end) - r(before.start))
  return r(after.end) - r(before.end)
}

const byTime = (a: Measurement, b: Measurement) => a.takenAt.localeCompare(b.takenAt)

/** The last reading of each day, oldest first. */
function lastPerDay(readings: Measurement[]): Measurement[] {
  const days = new Map<string, Measurement>()
  for (const m of [...readings].sort(byTime)) days.set(dayOf(m.takenAt), m)
  return [...days.values()]
}

const statusOf = (m: Measurement | null): LimitStatus => (!m || m.limited === null ? 'unknown' : m.limited ? 'limited' : 'normal')

/** Readings of this type with an end value; the rest can't be drawn or compared. */
const usable = (all: Measurement[], romType: RomType) => all.filter((m) => m.romType === romType && m.end !== null)

/** On how many days a side was measured (so the other side can get its own columns when it has visits too). */
export function visitDays(all: Measurement[], romType: RomType, side: Side): number {
  return new Set(usable(all, romType).filter((m) => m.side === side).map((m) => dayOf(m.takenAt))).size
}

/**
 * The side whose visits make the columns: the affected side when it has readings, otherwise the
 * side with more visits (the right one on a tie).
 */
export function sheetSide(all: Measurement[], romType: RomType, affected: AffectedSide): Side {
  const days = (side: Side) => visitDays(all, romType, side)
  if ((affected === 'left' || affected === 'right') && days(affected) > 0) return affected
  return days('left') > days('right') ? 'left' : 'right'
}

/** Builds the sheet for one ROM type with the given side's visits as columns. */
export function buildSheet(all: Measurement[], romType: RomType, side: Side): Sheet {
  const readings = usable(all, romType)
  const other = otherSide(side)
  const movements = [...new Set(readings.map((m) => m.movement))].sort((a, b) => MOVEMENT_ORDER.indexOf(a) - MOVEMENT_ORDER.indexOf(b))
  const rows: SheetRow[] = movements.map((movement) => {
    const own = lastPerDay(readings.filter((m) => m.movement === movement && m.side === side))
    const theirs = readings.filter((m) => m.movement === movement && m.side === other).sort(byTime)
    const history = own.map((reading, i) => ({ reading, change: i > 0 ? rangeChange(own[i - 1], reading) : null }))
    const latest = own[own.length - 1] ?? null
    const reference = theirs[theirs.length - 1] ?? null
    return {
      movement,
      joint: bodyJointOfMovement(movement),
      normal: (latest ?? reference)?.normal ?? null,
      history,
      reference,
      status: statusOf(latest),
    }
  })
  const visits = [...new Set(rows.flatMap((r) => r.history.map((c) => dayOf(c.reading.takenAt))))].sort()
  const groups = BODY_JOINTS.map((joint) => ({ joint, rows: rows.filter((r) => r.joint === joint) })).filter((g) => g.rows.length > 0)
  return { side, other, visits, groups }
}

/** The row's reading on a visit day, or null if it wasn't measured then. */
export function cellOn(row: SheetRow, day: string): SheetCell | null {
  return row.history.find((c) => dayOf(c.reading.takenAt) === day) ?? null
}

export const latestCell = (row: SheetRow): SheetCell | null => row.history[row.history.length - 1] ?? null

/** Visit days of one joint's movements, oldest first. */
export function groupVisits(group: SheetGroup): string[] {
  return [...new Set(group.rows.flatMap((r) => r.history.map((c) => dayOf(c.reading.takenAt))))].sort()
}

/** The degrees a row's bars stand for: a little past the normal end, or past its furthest reading. */
export function barScale(row: SheetRow): number {
  const ends = [...row.history.map((c) => c.reading.end ?? 0), row.reference?.end ?? 0]
  return Math.max(row.normal?.end ?? 0, ...ends) * 1.12 || 1
}

/** Degrees short of normal at the newest reading (end and start together); null if it can't tell. */
export function shortfall(reading: Measurement | null, normal: NormalRange | null): number | null {
  if (!reading || !normal) return null
  const { endShort, startShort } = checkLimit({ start: reading.start, end: reading.end }, normal)
  if (endShort === null) return null
  return Math.round(endShort) + Math.max(0, Math.round(startShort ?? 0))
}

/** The movement that matters most in a list of rows: the one furthest from normal, else the first. */
export function keyRow(rows: SheetRow[]): SheetRow | null {
  let best: SheetRow | null = null
  let most = -Infinity
  for (const row of rows) {
    const short = shortfall(latestCell(row)?.reading ?? null, row.normal)
    if (short !== null && short > most) {
      best = row
      most = short
    }
  }
  return best ?? rows[0] ?? null
}

/** The same for the other side's readings. */
export function keyReference(rows: SheetRow[]): SheetRow | null {
  let best: SheetRow | null = null
  let most = -Infinity
  for (const row of rows) {
    if (!row.reference) continue
    const short = shortfall(row.reference, row.normal) ?? -1
    if (short > most) {
      best = row
      most = short
    }
  }
  return best
}

/** A joint from its readings' flags: limited if any is, normal if all that can tell are. */
function pointStatus(flags: LimitStatus[]): JointStatus {
  if (flags.includes('limited')) return 'limited'
  if (flags.includes('normal')) return 'normal'
  return 'not-measured'
}

/**
 * What the body map shows: each joint measured on either side, on both sides (a side without a
 * reading says "not measured yet"). Joints with no readings at all are left off.
 */
export function bodyStatus(sheet: Sheet): Partial<Record<BodyPoint, JointStatus>> {
  const status: Partial<Record<BodyPoint, JointStatus>> = {}
  for (const { joint, rows } of sheet.groups) {
    status[`${sheet.side}.${joint}`] = pointStatus(rows.filter((r) => r.history.length > 0).map((r) => r.status))
    status[`${sheet.other}.${joint}`] = pointStatus(rows.filter((r) => r.reference).map((r) => statusOf(r.reference)))
  }
  return status
}

/** Joints with no readings of this type on either side. */
export const unmeasuredJoints = (sheet: Sheet): BodyJoint[] => BODY_JOINTS.filter((j) => !sheet.groups.some((g) => g.joint === j))

export interface GroupCount {
  limited: number
  measured: number
}

/** How many of a joint's movements are limited at their newest reading. */
export function groupCount(rows: SheetRow[]): GroupCount {
  const measured = rows.filter((r) => r.history.length > 0)
  return { limited: measured.filter((r) => r.status === 'limited').length, measured: measured.length }
}

export interface SheetSummary extends GroupCount {
  /** Movements measured at more than one visit, and how many of them have more range than at the first. */
  compared: number
  better: number
}

/** The line under the patient's name: limited now, and better than at the first visit. */
export function sheetSummary(sheet: Sheet): SheetSummary {
  const rows = sheet.groups.flatMap((g) => g.rows)
  const compared = rows.filter((r) => r.history.length > 1)
  const better = compared.filter((r) => (rangeChange(r.history[0].reading, r.history[r.history.length - 1].reading) ?? 0) > 0)
  return { ...groupCount(rows), compared: compared.length, better: better.length }
}

/** The row to show first: the one furthest from normal, in its joint. */
export function startingRow(sheet: Sheet): SheetRow | null {
  return keyRow(sheet.groups.flatMap((g) => g.rows))
}

