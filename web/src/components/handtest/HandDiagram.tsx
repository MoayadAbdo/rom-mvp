import type { Side } from '../../features/body/side'
import type { Digit, Grade } from '../../features/handtest/handScores'

/** What one callout says: a share bar, a grade badge and lines of values, any of them. */
export interface Callout {
  title: string
  share?: number | null
  grade?: Grade | null
  lines: string[]
}

interface Props {
  side: Side
  callouts: Record<Digit, Callout>
}

const W = 680
const H = 620
interface Pt {
  x: number
  y: number
}

/** The hand drawn as the right hand seen from the front (thumb on the picture's left); the left hand is its mirror. */
const FINGER: Record<Digit, { base: Pt; tip: Pt; width: number }> = {
  index: { base: { x: 258, y: 340 }, tip: { x: 238, y: 172 }, width: 50 },
  middle: { base: { x: 312, y: 334 }, tip: { x: 314, y: 128 }, width: 52 },
  ring: { base: { x: 364, y: 340 }, tip: { x: 378, y: 156 }, width: 48 },
  little: { base: { x: 412, y: 356 }, tip: { x: 442, y: 228 }, width: 42 },
  thumb: { base: { x: 236, y: 452 }, tip: { x: 148, y: 366 }, width: 50 },
}

/** Where each callout's text starts, and which way it reads (toward the hand). */
const LABEL: Record<Digit, { at: Pt; toward: 'right' | 'left' }> = {
  middle: { at: { x: 36, y: 60 }, toward: 'right' },
  index: { at: { x: 36, y: 250 }, toward: 'right' },
  thumb: { at: { x: 36, y: 470 }, toward: 'right' },
  ring: { at: { x: 644, y: 84 }, toward: 'left' },
  little: { at: { x: 644, y: 330 }, toward: 'left' },
}

const PALM = 'M 228 330 Q 222 312 246 310 L 430 322 Q 452 326 448 352 L 432 486 Q 420 548 356 556 L 296 556 Q 236 548 228 490 Z'
const BAR = 150

export function HandDiagram({ side, callouts }: Props) {
  // The left hand is drawn mirrored; text stays readable (only positions flip).
  const flip = side === 'left'
  const fx = (x: number) => (flip ? W - x : x)
  return (
    <svg className="hand-diagram" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${side} hand results`}>
      <g className="hand-shape" transform={flip ? `translate(${W} 0) scale(-1 1)` : undefined}>
        <path className="hand-skin" d={PALM} />
        <rect className="hand-skin" x="268" y="540" width="116" height="80" rx="18" />
        {Object.entries(FINGER).map(([digit, f]) => (
          <line key={digit} className="hand-finger" x1={f.base.x} y1={f.base.y} x2={f.tip.x} y2={f.tip.y} strokeWidth={f.width} />
        ))}
      </g>
      {(Object.keys(FINGER) as Digit[]).map((digit) => {
        const f = FINGER[digit]
        const label = LABEL[digit]
        const toward = flip ? (label.toward === 'right' ? 'left' : 'right') : label.toward
        const at = { x: fx(label.at.x), y: label.at.y }
        const tip = { x: fx(f.tip.x), y: f.tip.y - f.width / 2 + 6 }
        const anchor = toward === 'right' ? 'start' : 'end'
        const lineStart = { x: at.x + (toward === 'right' ? 172 : -172), y: at.y - 8 }
        return (
          <g key={digit} className="callout">
            <path className="callout-line" d={`M ${lineStart.x} ${lineStart.y} H ${tip.x} V ${tip.y}`} />
            <circle className="callout-dot" cx={lineStart.x} cy={lineStart.y} r="5" />
            <circle className="callout-dot" cx={tip.x} cy={tip.y} r="5" />
            <CalloutText callout={callouts[digit]} at={at} anchor={anchor} />
          </g>
        )
      })}
    </svg>
  )
}

function CalloutText({ callout, at, anchor }: { callout: Callout; at: Pt; anchor: 'start' | 'end' }) {
  const left = anchor === 'start' ? at.x : at.x - BAR
  let y = at.y
  const parts = [
    <text key="title" className="callout-title" x={at.x} y={y} textAnchor={anchor}>
      {callout.title}
    </text>,
  ]
  if (callout.share !== undefined) {
    y += 22
    parts.push(
      <g key="bar">
        <rect className="callout-bar" x={left} y={y - 10} width={BAR} height="10" rx="5" />
        {callout.share !== null && <rect className="callout-bar-fill" x={left} y={y - 10} width={BAR * callout.share} height="10" rx="5" />}
      </g>,
    )
  }
  if (callout.grade !== undefined) {
    y += 34
    parts.push(
      <g key="grade">
        <rect className={`callout-grade grade-${(callout.grade ?? 'none').toLowerCase()}`} x={left} y={y - 24} width={BAR} height="32" rx="6" />
        <text className="callout-grade-text" x={left + BAR / 2} y={y - 3} textAnchor="middle">
          {callout.grade ?? 'Not measured'}
        </text>
      </g>,
    )
  }
  callout.lines.forEach((line, i) => {
    y += i === 0 ? 30 : 24
    parts.push(
      <text key={`line-${i}`} className={i === 0 && callout.share !== undefined ? 'callout-value strong' : 'callout-value'} x={at.x} y={y} textAnchor={anchor}>
        {line}
      </text>,
    )
  })
  return <>{parts}</>
}
