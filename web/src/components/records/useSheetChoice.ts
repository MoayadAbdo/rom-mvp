import { useMemo, useState } from 'react'
import { otherSide, type Side } from '../../features/body/side'
import { romTypesUsed } from '../../features/records/history'
import { buildSheet, sheetSide, visitDays } from '../../features/records/patientSheet'
import type { AffectedSide, Measurement, RomType } from '../../features/records/types'

/** The ROM type and side a patient's sheet shows, and the sheet built for them (both patient views). */
export function useSheetChoice(measurements: Measurement[], affectedSide: AffectedSide) {
  const used = romTypesUsed(measurements)
  const [romType, setType] = useState<RomType>(used[0] ?? 'AROM')
  const [sideChoice, setSideChoice] = useState<Side | null>(null)
  const side = sideChoice ?? sheetSide(measurements, romType, affectedSide)
  const sheet = useMemo(() => buildSheet(measurements, romType, side), [measurements, romType, side])
  const otherVisits = visitDays(measurements, romType, otherSide(side))
  const onlyOneSide = affectedSide === 'left' || affectedSide === 'right'
  const canSwitchSide = visitDays(measurements, romType, side) > 0 && otherVisits > 0 && (otherVisits > 1 || !onlyOneSide)
  const setRomType = (t: RomType) => {
    setType(t)
    setSideChoice(null)
  }
  return { used, romType, setRomType, side, setSideChoice, sheet, otherVisits, canSwitchSide }
}
