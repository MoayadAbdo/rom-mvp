import type { Side } from '../../features/body/side'
import { dayNumber, degreeAxis, progressNumbers, spacedLabels, type ProgressPoint } from '../../features/records/progress'
import type { NormalRange } from '../../features/records/types'
import { useWidth } from '../../hooks/useWidth'
import { text } from '../../text'
import { dayLabel } from './names'
import { patientText as T } from './patientText'
import '../../screens/patient.css'

interface Props {
  title: string
  /** The sheet's side, oldest first. */
  points: ProgressPoint[]
  normal: NormalRange | null
  /** The other side's latest end reading, drawn as a line to compare with. */
  reference: { side: Side; end: number } | null
  /** Smaller, for a phone. */
  compact?: boolean
}

/** End reading at each visit over time, with the normal end and the other side as lines. */
export function ProgressChart({ title, points, normal, reference, compact = false }: Props) {
  const nums = progressNumbers(points, normal)
  return (
    <figure className={`pp-chart ${compact ? 'compact' : ''}`}>
      <figcaption className="pp-chart-head">
        <h3>{title}</h3>
        <ChartNumbers nums={nums} single={points.length === 1 ? points[0].day : null} />
      </figcaption>
      {points.length > 0 && <Plot points={points} normal={normal} reference={reference} compact={compact} title={title} toNormal={nums.toNormal} />}
    </figure>
  )
}

/** "+22° since 23 Oct" and "28° to normal", as numbers. */
function ChartNumbers({ nums, single }: { nums: ReturnType<typeof progressNumbers>; single: string | null }) {
  const { since, firstDay, toNormal } = nums
  return (
    <p className="pp-chart-nums">
      {since !== null && firstDay && (
        <span>
          <b className="num">{T.since(since)}</b> {T.sinceDate(dayLabel(firstDay))}
        </span>
      )}
      {single && <span className="pp-chart-one">{T.oneVisit(dayLabel(single))}</span>}
      {toNormal !== null &&
        (toNormal > 0 ? (
          <span>
            <b className="num">{T.toNormal(toNormal)}</b> {T.toNormalWords}
          </span>
        ) : (
          <span>{toNormal === 0 ? T.atNormal : T.pastNormal(-toNormal)}</span>
        ))}
    </p>
  )
}

const PAD = { left: 40, top: 26, bottom: 30 }

function Plot({ points, normal, reference, compact, title, toNormal }: Props & { toNormal: number | null }) {
  const { ref, width } = useWidth<HTMLDivElement>(compact ? 340 : 480)
  const W = Math.max(240, width)
  const H = compact ? 200 : 236
  const padEnd = compact ? 74 : 92
  const rtl = text.dir === 'rtl' || document.documentElement.dir === 'rtl'
  // Numbers always read left to right; words in the page's direction.
  const words = rtl ? 'rtl' : 'ltr'
  const r = Math.round
  const ends = points.map((p) => r(p.end))
  const axis = degreeAxis([...ends, ...(normal ? [normal.end] : []), ...(reference ? [r(reference.end)] : [])])
  const days = points.map((p) => dayNumber(p.day))
  const [d0, d1] = [days[0], days[days.length - 1]]
  const inner = { from: PAD.left + 18, to: W - padEnd - 10 }
  const fx = (d: number) => (d1 === d0 ? (inner.from + inner.to) / 2 : inner.from + ((d - d0) / (d1 - d0)) * (inner.to - inner.from))
  const X = (d: number) => (rtl ? W - fx(d) : fx(d))
  const Y = (v: number) => PAD.top + (1 - (v - axis.min) / (axis.max - axis.min)) * (H - PAD.top - PAD.bottom)
  const plotStart = rtl ? W - PAD.left : PAD.left
  const plotEnd = rtl ? padEnd : W - padEnd
  // Anchors for left-to-right numbers, mirrored on a right-to-left page.
  const anchor = (a: 'start' | 'end') => (rtl ? (a === 'start' ? 'end' : 'start') : a)
  const sign = rtl ? -1 : 1

  const xs = days.map(fx)
  const showDate = spacedLabels(xs, compact ? 46 : 54)
  const showValue = spacedLabels(xs, 30)
  const last = points.length - 1
  const lx = X(days[last])
  const ly = Y(ends[last])

  const normalY = normal ? Y(normal.end) : null
  const refY = reference ? Y(r(reference.end)) : null
  const lines: { y: number; text: string; cls: string }[] = []
  if (normal && reference && Math.abs(normalY! - refY!) < 1) lines.push({ y: normalY! - 7, text: T.bothLines(reference.side, normal.end), cls: 'normal' })
  else {
    const normalUp = !reference || normal!.end >= reference.end
    if (normal) lines.push({ y: normalUp ? normalY! - 7 : normalY! + 15, text: T.normalEnd(normal.end), cls: 'normal' })
    if (reference) lines.push({ y: normalUp ? refY! + 15 : refY! - 7, text: T.otherLine(reference.side, r(reference.end)), cls: 'ref' })
  }
  const label = T.chartLabel(
    title,
    [points.map((p, i) => `${dayLabel(p.day)} ${ends[i]}°`).join(', '), ...lines.map((l) => l.text)].join('. '),
  )
  const bx = lx + sign * 20

  return (
    <div className="pp-plot" ref={ref}>
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} role="img" aria-label={label}>
        {axis.ticks.map((v) => (
          <g key={v}>
            <line className="pp-grid" x1={plotStart} x2={plotEnd} y1={Y(v)} y2={Y(v)} />
            <text className="pp-axis" x={rtl ? W - PAD.left + 8 : PAD.left - 8} y={Y(v) + 4} textAnchor={anchor('end')} direction="ltr">
              {v}°
            </text>
          </g>
        ))}
        {points.map((p, i) =>
          showDate[i] ? (
            <text key={p.day} className="pp-axis date" x={X(days[i])} y={H - 8} textAnchor="middle" direction={words}>
              {dayLabel(p.day)}
            </text>
          ) : null,
        )}
        {normal && <line className="pp-normal-line" x1={plotStart} x2={plotEnd} y1={normalY!} y2={normalY!} />}
        {reference && <line className="pp-ref-line" x1={plotStart} x2={plotEnd} y1={refY!} y2={refY!} />}
        {lines.map((l) => (
          <text key={l.cls} className={`pp-line-label ${l.cls}`} x={plotStart + sign * 4} y={l.y} textAnchor="start" direction={words}>
            {l.text}
          </text>
        ))}
        {points.length > 1 && <polyline className="pp-trend" points={points.map((_, i) => `${X(days[i])},${Y(ends[i])}`).join(' ')} />}
        {points.map((p, i) => (
          <g key={p.day}>
            <circle className={`pp-pt ${i === last ? 'last' : ''}`} cx={X(days[i])} cy={Y(ends[i])} r={i === last ? 6 : 4.5} />
            {showValue[i] && (
              <text className={`pp-val ${i === last ? 'last' : ''}`} x={X(days[i])} y={Y(ends[i]) - 12} textAnchor="middle" direction="ltr">
                {ends[i]}°
              </text>
            )}
          </g>
        ))}
        {normal && toNormal !== null && toNormal > 0 && (
          <g className="pp-gap">
            <path d={`M ${bx - sign * 5} ${ly} H ${bx} V ${normalY!} H ${bx - sign * 5}`} />
            <text x={bx + sign * 7} y={(ly + normalY!) / 2 - 2} textAnchor={anchor('start')} direction="ltr" className="pp-gap-n">
              {toNormal}°
            </text>
            <text x={bx + sign * 7} y={(ly + normalY!) / 2 + 13} textAnchor="start" direction={words} className="pp-gap-w">
              {T.toNormalWords}
            </text>
          </g>
        )}
      </svg>
    </div>
  )
}
