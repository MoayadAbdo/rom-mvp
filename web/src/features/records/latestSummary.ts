import type { Side } from '../body/side'
import { romTypesUsed } from './history'
import { buildSheet, dayOf, sheetSide, type Sheet } from './patientSheet'
import type { AffectedSide, Measurement, RomType } from './types'

/**
 * The one summary every screen shows: of the movements on the sheet's side, how many are limited at
 * their newest reading, as of the latest visit day. The patient list, the patient page (both views),
 * the report and the saved screen all read it, so their numbers always agree.
 */
export interface LatestSummary {
  limited: number
  total: number
  side: Side
  /** The latest visit day, yyyy-mm-dd. */
  day: string
}

/** The summary of a sheet: what the patient page shows for the type and side in view. */
export function sheetLatest(sheet: Sheet): LatestSummary | null {
  const rows = sheet.groups.flatMap((g) => g.rows).filter((r) => r.history.length > 0)
  const day = sheet.visits[sheet.visits.length - 1]
  if (rows.length === 0 || !day) return null
  return { limited: rows.filter((r) => r.status === 'limited').length, total: rows.length, side: sheet.side, day }
}

/**
 * The summary the patient page opens on: the first type measured, on the side the page picks. With
 * `asOf` only readings up to that day count (the saved screen of an older visit); `romType` picks a type.
 */
export function patientLatest(all: Measurement[], affected: AffectedSide, options: { asOf?: string; romType?: RomType } = {}): LatestSummary | null {
  const readings = options.asOf ? all.filter((m) => dayOf(m.takenAt) <= options.asOf!) : all
  const romType = options.romType ?? romTypesUsed(readings)[0]
  if (!romType) return null
  return sheetLatest(buildSheet(readings, romType, sheetSide(readings, romType, affected)))
}
