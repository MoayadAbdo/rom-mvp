import type { Side } from '../../features/body/side'
import type { MovementId } from '../../features/movements/types'
import { series } from '../../features/records/history'
import type { Measurement, RomType } from '../../features/records/types'
import { useWidth } from '../../hooks/useWidth'
import { formatDate, formatShortDate, text } from '../../text'
import { formatRange } from './format'

interface Props {
  measurements: Measurement[]
  movement: MovementId
  romType: RomType
}

const PAD = { left: 40, right: 92, top: 18, bottom: 30 }
const SIDES: Side[] = ['left', 'right']

/** Nice round top for the degree axis. */
const ceilTo = (v: number, step: number) => Math.ceil(v / step) * step

/** End reading of one movement over time, left and right, with the normal end for reference. */
export function TrendChart({ measurements, movement, romType }: Props) {
  // Drawn at the real width, so text stays readable on a phone.
  const { ref, width: W } = useWidth<HTMLElement>(720)
  const H = W < 480 ? 200 : 250
  const lines = { left: series(measurements, movement, romType, 'left'), right: series(measurements, movement, romType, 'right') }
  const all = [...lines.left, ...lines.right]
  const normal = all.find((m) => m.normal)?.normal ?? null
  const times = all.map((m) => Date.parse(m.takenAt))
  const [t0, t1] = [Math.min(...times), Math.max(...times)]
  const top = ceilTo(Math.max(normal?.end ?? 0, ...all.map((m) => m.end ?? 0)) * 1.08, 30)
  const x = (iso: string) =>
    t1 === t0 ? (PAD.left + W - PAD.right) / 2 : PAD.left + ((Date.parse(iso) - t0) / (t1 - t0)) * (W - PAD.left - PAD.right)
  const y = (v: number) => PAD.top + (1 - v / top) * (H - PAD.top - PAD.bottom)
  const ticks = [0, 1, 2, 3].map((i) => Math.round((top / 3) * i))
  const dates = [...new Set(all.map((m) => m.takenAt.slice(0, 10)))].sort()
  // Date labels that would touch are dropped, keeping the newest.
  const shown = new Set<string>()
  let lastX = Infinity
  for (const d of [...dates].reverse()) {
    if (lastX - x(d + 'T12:00:00') < 48) continue
    shown.add(d)
    lastX = x(d + 'T12:00:00')
  }
  const label = `${text.profile.progress}: ${SIDES.map((s) => `${text.sides[s]} ${lines[s].map((m) => `${Math.round(m.end!)}°`).join(', ')}`).join('; ')}`

  return (
    <figure className="trend" ref={ref}>
      <div className="trend-legend">
        {SIDES.map((s) => (
          <span key={s}>
            <i className={`trend-key trend-${s}`} />
            {text.sides[s]}
          </span>
        ))}
        {normal && (
          <span>
            <i className="trend-key trend-normal" />
            {text.form.normal(normal.start, normal.end)}
          </span>
        )}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
        {ticks.map((v) => (
          <g key={v}>
            <line className="trend-grid" x1={PAD.left} x2={W - PAD.right} y1={y(v)} y2={y(v)} />
            <text className="trend-axis" x={PAD.left - 8} y={y(v) + 4} textAnchor="end">
              {v}°
            </text>
          </g>
        ))}
        {dates
          .filter((d) => shown.has(d))
          .map((d) => (
            <text key={d} className="trend-axis" x={x(d + 'T12:00:00')} y={H - 8} textAnchor="middle">
              {formatShortDate(d + 'T12:00:00')}
            </text>
          ))}
        {normal && <line className="trend-normal-line" x1={PAD.left} x2={W - PAD.right} y1={y(normal.end)} y2={y(normal.end)} />}
        {SIDES.map((s) => {
          const points = lines[s]
          const last = points[points.length - 1]
          return (
            <g key={s} className={`trend-${s}`}>
              {points.length > 1 && <polyline className="trend-line" points={points.map((m) => `${x(m.takenAt)},${y(m.end!)}`).join(' ')} />}
              {points.map((m) => (
                <circle key={m.id} className="trend-dot" cx={x(m.takenAt)} cy={y(m.end!)} r="4.5">
                  <title>{`${text.sides[s]}, ${formatDate(m.takenAt)}: ${formatRange(m.start, m.end)}`}</title>
                </circle>
              ))}
              {last && (
                <text className="trend-label" x={x(last.takenAt) + 10} y={y(last.end!) + (s === 'left' ? -6 : 14)}>
                  {`${text.sides[s]} ${Math.round(last.end!)}°`}
                </text>
              )}
            </g>
          )
        })}
      </svg>
      <details className="trend-table">
        <summary>{text.profile.showTable}</summary>
        <table className="plain">
          <thead>
            <tr>
              <th scope="col">{text.profile.date}</th>
              <th scope="col">{text.sides.left}</th>
              <th scope="col">{text.sides.right}</th>
            </tr>
          </thead>
          <tbody>
            {dates.map((d) => {
              const on = (s: Side) => lines[s].filter((m) => m.takenAt.startsWith(d)).pop()
              const cell = (m: Measurement | undefined) => <span className="num">{m ? formatRange(m.start, m.end) : '–'}</span>
              return (
                <tr key={d}>
                  <td>{formatDate(d + 'T12:00:00')}</td>
                  <td>{cell(on('left'))}</td>
                  <td>{cell(on('right'))}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </details>
    </figure>
  )
}
