/** Column widths of the record sheet, in pixels. */
export const SHEET_COLUMNS = { movement: 136, reference: 74, visit: 72, latest: 104, status: 80 }

/** The sheet's width with this many visit columns. */
export function sheetWidth(visits: number, withReference: boolean, c = SHEET_COLUMNS): number {
  return c.movement + (withReference ? c.reference : 0) + Math.max(0, visits - 1) * c.visit + (visits > 0 ? c.latest : 0) + c.status
}

/**
 * How many of the most recent visits fit in `width`, between 1 and `most`: the latest visit and the
 * status always show, older visits are dropped first (they stay in the chart and behind "Show all").
 */
export function visitsThatFit(width: number, withReference: boolean, most: number, c = SHEET_COLUMNS): number {
  let n = 1
  while (n < most && sheetWidth(n + 1, withReference, c) <= width) n++
  return n
}
