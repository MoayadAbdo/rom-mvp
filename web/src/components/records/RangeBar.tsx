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
  /** An older visit: drawn grey, so the newest reading stands out (also in black and white). */
  past?: boolean
}

const pct = (v: number, scale: number) => `${Math.max(0, Math.min(100, (v / scale) * 100))}%`

/** Measured range on a thin track, with a tick at the end of normal. The words beside it carry the meaning. */
export function RangeBar({ start, end, normal, scale, limited, mirrored, past = false }: Props) {
  const from = Math.max(0, start ?? 0)
  return (
    <span className={`range-bar${mirrored ? ' mirrored' : ''}${past ? ' past' : ''}`} aria-hidden="true">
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
