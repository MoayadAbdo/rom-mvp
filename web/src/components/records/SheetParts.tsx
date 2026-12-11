import type { LimitStatus } from '../../features/records/limitation'
import type { Measurement, NormalRange } from '../../features/records/types'
import { formatRange } from './format'
import { patientText as T } from './patientText'
import '../../screens/patient.css'

/** "0–52°" with a quiet "0–", "8–131°", or the one reading there is. Always left to right. */
export function Range({ reading }: { reading: Measurement }) {
  const { start, end } = reading
  if (start !== null && end !== null && Math.round(start) === 0)
    return (
      <span className="pp-n num">
        <i>0–</i>
        {Math.round(end)}°
      </span>
    )
  return <span className="pp-n num">{formatRange(start, end)}</span>
}

const pct = (v: number, scale: number) => `${Math.max(0, Math.min(100, (v / scale) * 100))}%`

/** The range as a bar against normal: the tick marks the end of normal. Words carry the meaning; this is a picture of them. */
export function SheetBar({ reading, normal, scale, strong }: { reading: Measurement; normal: NormalRange | null; scale: number; strong?: boolean }) {
  const from = Math.max(0, reading.start ?? 0)
  const to = reading.end ?? from
  return (
    <span className={`pp-bar ${strong ? 'strong' : ''}`} aria-hidden="true">
      <b style={{ insetInlineStart: pct(from, scale), width: pct(to - from, scale) }} />
      {normal && <u style={{ insetInlineStart: pct(normal.end, scale) }} />}
    </span>
  )
}

const WORD: Record<LimitStatus, string> = { limited: T.status_limited, normal: T.status_normal, unknown: T.status_unknown }

/** Limited / Normal in words, never colour alone. */
export function StatusBadge({ status }: { status: LimitStatus }) {
  return <span className={`pp-badge ${status}`}>{WORD[status]}</span>
}

/** Any words in a badge's look, e.g. "3 of 4 limited". */
export function CountBadge({ limited, children }: { limited: boolean; children: string }) {
  return <span className={`pp-badge ${limited ? 'limited' : 'normal'}`}>{children}</span>
}
