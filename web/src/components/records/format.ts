import { MOVEMENTS } from '../../features/movements/catalog'
import type { MovementId } from '../../features/movements/types'
import { text } from '../../text'

const deg = (v: number) => `${Math.round(v)}°`

/** "8–131°"; with a skipped step only the other reading ("131°", "from 8°"). */
export function formatRange(start: number | null, end: number | null): string {
  if (start !== null && end !== null) return `${Math.round(start)}–${deg(end)}`
  if (end !== null) return deg(end)
  if (start !== null) return text.form.fromOnly(deg(start))
  return '–'
}

export const movementName = (id: MovementId) => MOVEMENTS[id].name
