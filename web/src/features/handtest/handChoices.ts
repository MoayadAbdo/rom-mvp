import type { Side } from '../body/side'

export type HandsChoice = 'right' | 'left' | 'both'

/** The hands measured for each choice, in the order they are measured. */
export const HAND_CHOICES: Record<HandsChoice, Side[]> = { both: ['left', 'right'], left: ['left'], right: ['right'] }

/** The same order and words as the arms' choice: both first, then left, then right. */
export const HAND_OPTIONS: { value: HandsChoice; label: string }[] = [
  { value: 'both', label: 'Both hands' },
  { value: 'left', label: 'Left only' },
  { value: 'right', label: 'Right only' },
]
