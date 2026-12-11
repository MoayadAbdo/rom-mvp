/** Where a pick-one list opens so it stays on the screen. Plain numbers in, plain numbers out. */

export interface Placement {
  /** Open over the button instead of under it. */
  up: boolean
  /** The list's height limit (px); it scrolls past this. */
  maxHeight: number
}

/** Space kept between the list and the edge of the screen (px). */
export const EDGE = 8

/**
 * Open downward when the list fits below the button, otherwise toward the side with more room.
 * `above` and `below` are the distances from the button to the top and bottom of the screen.
 */
export function listPlacement(listHeight: number, above: number, below: number, edge = EDGE): Placement {
  const roomBelow = Math.max(0, below - edge)
  const roomAbove = Math.max(0, above - edge)
  const up = listHeight > roomBelow && roomAbove > roomBelow
  return { up, maxHeight: Math.min(listHeight, up ? roomAbove : roomBelow) }
}

/**
 * Line the list up with the button's start edge, or with its end edge when that would run off the screen.
 * `roomFromStart` is the distance from the button's start edge to the far side of the screen.
 */
export function listAlign(listWidth: number, roomFromStart: number, edge = EDGE): 'start' | 'end' {
  return listWidth <= roomFromStart - edge ? 'start' : 'end'
}

/** The list's new scroll position, so the active row shows in full. Unchanged when it already does. */
export function scrollToShow(rowTop: number, rowHeight: number, scrollTop: number, viewHeight: number): number {
  if (rowTop < scrollTop) return rowTop
  if (rowTop + rowHeight > scrollTop + viewHeight) return rowTop + rowHeight - viewHeight
  return scrollTop
}
