import type { Side } from '../body/side'

/** The arms chosen before measuring without a patient, in the order they are measured. */
export const ARM_CHOICES: Record<'both' | 'left' | 'right', Side[]> = { both: ['left', 'right'], left: ['left'], right: ['right'] }

const word = (s: Side) => (s === 'left' ? 'left' : 'right')

/**
 * What is measured now, in the visit's own order: "Now: left arm, then right", "Now: right arm".
 * `current` is the arm being measured (null before starting); arms before it are done.
 */
export function nowLine(order: Side[], current: Side | null, limb: 'arm' | 'hand'): string {
  if (order.length === 0) return ''
  const at = current ? Math.max(0, order.indexOf(current)) : 0
  const [now, ...rest] = order.slice(at)
  return rest.length ? `Now: ${word(now)} ${limb}, then ${rest.map(word).join(', then ')}` : `Now: ${word(now)} ${limb}`
}

/** The visit's sides in words, for the bar over the camera: "Both sides, left first", "Right side". */
export function sidesWords(order: Side[]): string {
  if (order.length > 1) return `Both sides, ${word(order[0])} first`
  return order[0] === 'left' ? 'Left side' : 'Right side'
}
