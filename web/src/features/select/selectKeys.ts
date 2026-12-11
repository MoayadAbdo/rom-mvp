/**
 * What each key does in a pick-one list, following the ARIA "select-only combobox" pattern.
 * Kept free of React and the page so it can be tested on its own.
 */

export type SelectAction = 'open' | 'close' | 'pick' | 'pickAndLeave' | 'first' | 'last' | 'next' | 'previous' | 'pageUp' | 'pageDown' | 'type'

export interface KeyPress {
  key: string
  altKey?: boolean
  ctrlKey?: boolean
  metaKey?: boolean
}

/** Rows moved by Page Up and Page Down. */
export const PAGE_ROWS = 10

/** A pause longer than this (ms) between letters starts a new search. */
export const TYPING_GAP = 500

/** A letter or digit typed to jump to an option. Space picks instead. */
export const isTypingKey = (e: KeyPress) => e.key.length === 1 && e.key !== ' ' && !e.altKey && !e.ctrlKey && !e.metaKey

/** The action for a key, or null to let the key do what it normally does. */
export function selectAction(e: KeyPress, open: boolean): SelectAction | null {
  if (isTypingKey(e)) return 'type'
  if (!open) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') return 'open'
    if (e.key === 'Home') return 'first'
    if (e.key === 'End') return 'last'
    return null
  }
  switch (e.key) {
    case 'ArrowDown':
      return 'next'
    case 'ArrowUp':
      return e.altKey ? 'pick' : 'previous'
    case 'Home':
      return 'first'
    case 'End':
      return 'last'
    case 'PageUp':
      return 'pageUp'
    case 'PageDown':
      return 'pageDown'
    case 'Enter':
    case ' ':
      return 'pick'
    case 'Escape':
      return 'close'
    case 'Tab':
      return 'pickAndLeave'
    default:
      return null
  }
}

/** The row an arrow, Home, End or Page key moves to. Stops at the ends, never wraps. -1 when the list is empty. */
export function moveTo(action: SelectAction, from: number, count: number): number {
  if (count === 0) return -1
  const last = count - 1
  const at = Math.min(Math.max(from, 0), last)
  switch (action) {
    case 'first':
      return 0
    case 'last':
      return last
    case 'next':
      return from < 0 ? 0 : Math.min(at + 1, last)
    case 'previous':
      return Math.max(at - 1, 0)
    case 'pageDown':
      return Math.min(at + PAGE_ROWS, last)
    case 'pageUp':
      return Math.max(at - PAGE_ROWS, 0)
    default:
      return at
  }
}

export interface Typed {
  text: string
  /** When the last letter was typed (ms). */
  at: number
}

/** The letters typed so far, after one more key. */
export function typedSoFar(before: Typed, key: string, now: number, gap = TYPING_GAP): Typed {
  return { text: (now - before.at > gap ? '' : before.text) + key, at: now }
}

/**
 * The option the typed letters jump to, or -1 when none starts with them.
 * One letter looks from the row after the active one, wrapping round, so typing "w" again steps through the
 * options that start with "w". More letters keep the active row while it still matches ("wr" stays on "Wrist").
 */
export function matchIndex(labels: string[], typed: string, active: number): number {
  const count = labels.length
  if (count === 0 || typed === '') return -1
  const text = typed.toLowerCase()
  const sameLetter = [...text].every((c) => c === text[0])
  const start = text.length > 1 && !sameLetter ? Math.max(active, 0) : active + 1
  const order = Array.from({ length: count }, (_, i) => (((start + i) % count) + count) % count)
  const startsWith = (prefix: string) => order.find((i) => labels[i].toLowerCase().startsWith(prefix))
  return startsWith(text) ?? (sameLetter ? startsWith(text[0]) : undefined) ?? -1
}
