import type { Side } from '../body/side'

export type HandsChoice = 'right' | 'left' | 'both'

/** The hands measured for each choice, in the order they are measured. */
export const HAND_CHOICES: Record<HandsChoice, Side[]> = { right: ['right'], left: ['left'], both: ['right', 'left'] }

export const HAND_OPTIONS: { value: HandsChoice; label: string }[] = [
  { value: 'right', label: 'Right hand' },
  { value: 'left', label: 'Left hand' },
  { value: 'both', label: 'Both hands' },
]
