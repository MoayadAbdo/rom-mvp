import type { CSSProperties } from 'react'
import type { Figure, Pose } from '../features/movements/types'

interface Point {
  x: number
  y: number
}

interface FigureSpec {
  /** 'none' = just the forearm and hand (wrist figures). */
  body: 'side' | 'front' | 'none'
  /** A table edge drawn under the forearm (path). */
  table?: string
  /** Draw the still part (upperArm) as body, so only the moving hand stands out. */
  stillAsBody?: boolean
  /** A faint head and body beside the forearm, to show where the arm goes. */
  person?: boolean
  /** Drawing area; shoulder figures get room above the head for a raised arm. */
  viewBox: string
  /** The joint the moving part turns around. */
  pivot: Point
  /** Upper arm drawn still (elbow figure only). */
  upperArm?: [Point, Point]
  /** Length of the moving part: forearm, or the whole straight arm. */
  length: number
  /** Elbow dot along the moving part (whole-arm figures). */
  elbowAt?: number
  /** Upper arm pointing out of the picture at the viewer (rotation figures): drawn as a disc. */
  armTowardViewer?: boolean
  /** Demo for each pose: [from, to] as readings in degrees. */
  demo: Record<Pose, [number, number]>
  radius: number
  /** Where a 0° reading is drawn: 0 = hanging straight down, 90 = pointing forward or out. */
  zero?: number
  /** -1 draws readings the other way: backward, or in across the body. */
  direction?: 1 | -1
}

/** Wrist figures: the forearm drawn still, the hand turning at the wrist. */
function wristFigure(setup: 'up' | 'table', way: 1 | -1, end: number, kind: 'side' | 'top' = 'side'): FigureSpec {
  const up = setup === 'up'
  return {
    body: 'none',
    stillAsBody: true,
    person: up,
    viewBox: '0 0 200 250',
    table: up ? 'M 40 236 L 160 236' : kind === 'side' ? 'M 10 142 L 122 142 L 122 210' : undefined,
    pivot: up ? { x: 100, y: 135 } : { x: 125, y: 130 },
    upperArm: up ? [{ x: 100, y: 225 }, { x: 100, y: 135 }] : [{ x: 30, y: 130 }, { x: 125, y: 130 }],
    length: 58,
    demo: { start: [20, 0], end: [0, end] },
    radius: 36,
    zero: up ? 180 : 90,
    direction: way,
  }
}

const WRIST_FIGURES: Record<Extract<Figure, `wrist-${string}`>, FigureSpec> = {
  'wrist-up-flex': wristFigure('up', -1, 75),
  'wrist-up-ext': wristFigure('up', 1, 65),
  'wrist-up-ulnar': wristFigure('up', -1, 28),
  'wrist-up-radial': wristFigure('up', 1, 18),
  'wrist-table-flex': wristFigure('table', -1, 75),
  'wrist-table-ext': wristFigure('table', 1, 65),
  'wrist-table-ulnar': wristFigure('table', -1, 28, 'top'),
  'wrist-table-radial': wristFigure('table', 1, 18, 'top'),
}

const FIGURES: Record<Figure, FigureSpec> = {
  elbow: {
    body: 'side',
    viewBox: '0 0 200 250',
    pivot: { x: 100, y: 136 },
    upperArm: [{ x: 100, y: 76 }, { x: 100, y: 136 }],
    length: 56,
    demo: { start: [75, 0], end: [0, 145] },
    radius: 34,
  },
  'shoulder-side': {
    body: 'side',
    viewBox: '0 -50 200 300',
    pivot: { x: 100, y: 76 },
    length: 112,
    elbowAt: 58,
    demo: { start: [40, 0], end: [0, 175] },
    radius: 42,
  },
  'shoulder-back': {
    body: 'side',
    viewBox: '0 -50 200 300',
    pivot: { x: 100, y: 76 },
    length: 112,
    elbowAt: 58,
    demo: { start: [30, 0], end: [0, 60] },
    radius: 42,
    direction: -1,
  },
  'shoulder-front': {
    body: 'front',
    viewBox: '0 -50 200 300',
    pivot: { x: 124, y: 68 },
    length: 112,
    elbowAt: 58,
    demo: { start: [40, 0], end: [0, 175] },
    radius: 42,
  },
  'shoulder-across': {
    body: 'front',
    viewBox: '0 -50 200 300',
    pivot: { x: 124, y: 68 },
    length: 112,
    elbowAt: 58,
    demo: { start: [30, 0], end: [0, 40] },
    radius: 42,
    direction: -1,
  },
  'shoulder-turn-up': {
    body: 'side',
    viewBox: '0 0 200 250',
    pivot: { x: 100, y: 76 },
    armTowardViewer: true,
    length: 56,
    demo: { start: [40, 0], end: [0, 90] },
    radius: 34,
    zero: 90,
  },
...WRIST_FIGURES,
  'shoulder-turn-down': {
    body: 'side',
    viewBox: '0 0 200 250',
    pivot: { x: 100, y: 76 },
    armTowardViewer: true,
    length: 56,
    demo: { start: [40, 0], end: [0, 70] },
    radius: 34,
    zero: 90,
    direction: -1,
  },
}

const at = (p: Point, deg: number, r: number) => {
  const rad = (deg * Math.PI) / 180
  return { x: p.x + r * Math.sin(rad), y: p.y + r * Math.cos(rad) }
}

function arc(p: Point, start: number, end: number, r: number) {
  const [from, to] = start <= end ? [start, end] : [end, start]
  const a = at(p, from, r)
  const b = at(p, to, r)
  return `M ${a.x} ${a.y} A ${r} ${r} 0 ${to - from > 180 ? 1 : 0} 0 ${b.x} ${b.y}`
}

/** Arm segment with a paper-coloured edge so it stands out from the body behind it. */
function Limb({ a, b }: { a: Point; b: Point }) {
  return (
    <>
      <line className="guide-edge" x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
      <line className="guide-arm" x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
    </>
  )
}

function SideBody() {
  return (
    <g className="guide-body">
      <circle cx="104" cy="38" r="15" />
      <path d="M 118 34 L 126 41 L 118 44 Z" />
      <rect x="87" y="58" width="26" height="94" rx="12" />
      <path className="guide-legs" d="M 95 146 L 92 236 L 106 236 M 106 146 L 110 236 L 124 236" />
    </g>
  )
}

function FrontBody() {
  return (
    <g className="guide-body">
      <circle cx="100" cy="34" r="15" />
      <rect x="80" y="54" width="40" height="96" rx="12" />
      <path className="guide-legs" d="M 92 146 L 88 236 L 78 236 M 108 146 L 112 236 L 122 236" />
      {/* the arm not being measured, resting by the side */}
      <path className="guide-legs" d="M 76 68 L 70 178" />
    </g>
  )
}

interface Props {
  figure: Figure
  /** Plays this pose's movement once and stops on it. */
  pose?: Pose
  /** Shows a measured range as an arc, with the arm at the end of it. */
  range?: { start: number; end: number }
  /** Typical range shown faintly for scale. */
  normalEnd?: number | null
}

/** Figure that demonstrates a movement, or shows a measured range. */
export function MoveGuide({ figure, pose, range, normalEnd = null }: Props) {
  const f = FIGURES[figure]
  const drawn = (reading: number) => (f.zero ?? 0) + (f.direction ?? 1) * reading
  const [from, to] = (pose ? f.demo[pose] : [0, 0]).map(drawn)
  const rest = range ? drawn(range.end) : to
  const swing: CSSProperties & Record<string, string> = {
    rotate: `${-rest}deg`,
    transformOrigin: `${f.pivot.x}px ${f.pivot.y}px`,
    '--from': `${-from}deg`,
    '--to': `${-to}deg`,
  }
  const hand = { x: f.pivot.x, y: f.pivot.y + f.length }
  const label = pose
    ? `Demo: ${pose === 'start' ? 'starting position' : 'move as far as you can'}`
    : range
      ? `Measured range ${Math.round(range.start)} to ${Math.round(range.end)} degrees`
      : 'Starting position'

  return (
    <svg className="guide" viewBox={f.viewBox} role="img" aria-label={label}>
      {normalEnd !== null && <path className="guide-normal" d={arc(f.pivot, drawn(0), drawn(normalEnd), f.radius)} />}
      {range && <path className="guide-range" d={arc(f.pivot, drawn(range.start), drawn(range.end), f.radius)} />}
      {f.person && (
        <g className="guide-person">
          <circle cx="58" cy="118" r="17" />
          <rect x="30" y="142" width="56" height="86" rx="14" />
        </g>
      )}
      {f.table && <path className="guide-table" d={f.table} />}
      {f.body === 'side' && <SideBody />}
      {f.body === 'front' && <FrontBody />}
      {f.upperArm && f.stillAsBody && <path className="guide-legs guide-forearm" d={`M ${f.upperArm[0].x} ${f.upperArm[0].y} L ${f.upperArm[1].x} ${f.upperArm[1].y}`} />}
      {f.upperArm && !f.stillAsBody && <Limb a={f.upperArm[0]} b={f.upperArm[1]} />}
      {f.armTowardViewer && <circle className="guide-hand" cx={f.pivot.x} cy={f.pivot.y} r="10" />}
      <g className={pose ? 'swing play' : 'swing'} style={swing}>
        <Limb a={f.pivot} b={hand} />
        {f.elbowAt && <circle className="guide-joint" cx={f.pivot.x} cy={f.pivot.y + f.elbowAt} r="3.5" />}
        <circle className="guide-hand" cx={hand.x} cy={hand.y} r="6.5" />
      </g>
      <circle className="guide-joint" cx={f.pivot.x} cy={f.pivot.y} r="4" />
    </svg>
  )
}
