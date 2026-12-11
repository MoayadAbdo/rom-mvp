import type { LatestSummary } from '../../features/records/latestSummary'
import { dayLabel } from './names'

const movements = (n: number) => `${n} ${n === 1 ? 'movement' : 'movements'}`

/** "4 of 7 movements limited", or "All 7 movements within normal": the same words on every screen. */
export const latestCount = (s: LatestSummary) =>
  s.total === 1 ? `1 movement, ${s.limited ? 'limited' : 'within normal'}` : s.limited === 0 ? `All ${movements(s.total)} within normal` : `${s.limited} of ${movements(s.total)} limited`

/** "Right side, as of 9 Dec": which side and which visit the count is for. */
export const latestScope = (s: LatestSummary) => `${s.side === 'left' ? 'Left' : 'Right'} side, as of ${dayLabel(s.day)}`

/** The whole line: "4 of 7 movements limited, right side, as of 9 Dec." */
export const latestLine = (s: LatestSummary) => `${latestCount(s)}, ${latestScope(s).charAt(0).toLowerCase()}${latestScope(s).slice(1)}.`
