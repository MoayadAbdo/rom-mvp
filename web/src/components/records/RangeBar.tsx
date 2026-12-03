import type { NormalRange } from '../../features/records/types'

interface Props {
  start: number | null
  end: number | null
  normal: NormalRange | null
  /** Degrees the full bar stands for, shared by both sides of a row. */
  scale: number
  limited: boolean | null
  /** The left side's bar grows away from the movement name, like the paper form. */
  mirrored: boolean
}

const pct = (v: number, scale: number) => `${Math.max(0, Math.min(100, (v / scale) * 100))}%`

/** Measured range over the normal range (light band, with a tick at its end). */
export function RangeBar({ start, end, normal, scale, limited, mirrored }: Props) {
  const from = Math.max(0, start ?? 0)
  return (
    <span className={mirrored ? 'range-bar mirrored' : 'range-bar'} aria-hidden="true">
      {normal && <span className="range-zone" style={{ insetInlineStart: pct(normal.start, scale), width: pct(normal.end - normal.start, scale) }} />}
      {end !== null && (
        <span
          className={limited ? 'range-fill limit' : 'range-fill'}
          style={{ insetInlineStart: pct(from, scale), width: pct(end - from, scale) }}
        />
      )}
      {normal && <span className="range-end" style={{ insetInlineStart: pct(normal.end, scale) }} />}
    </span>
  )
}
