import { useContext, useLayoutEffect, useRef, useState } from 'react'
import { BodyFigureContext } from './bodyFigureContext'
import { figureArt, type BodyFigure } from '../../features/records/bodyArt'
import type { Side } from '../../features/body/side'
import { BODY_JOINTS, SILHOUETTE_POINTS, type BodyPoint, type BodyPoints, type JointStatus } from '../../features/records/bodyJoints'
import { spreadLabels } from '../../features/records/labelSpread'
import { useWidth } from '../../hooks/useWidth'
import { readSwitches, silhouetteColour } from '../../features/display/displaySwitches'
import './bodyMap.css'

/** ?body=silhouette swaps the realistic picture for its silhouette: the same outline and joint points. */
const SILHOUETTE_LOOK = typeof location === 'undefined' ? null : silhouetteColour(readSwitches(location.search))

const WORD: Record<JointStatus, string> = {
  limited: 'Limited',
  normal: 'Normal',
  'not-measured': 'Not measured yet',
  picked: 'Picked',
  add: 'Tap to add',
}
const NAME: Record<string, string> = { shoulder: 'Shoulder', elbow: 'Elbow', forearm: 'Forearm', wrist: 'Wrist', hand: 'Hand' }

/** A realistic picture of the body (front view) with its own joint points; the drawn figure is used until there is one. */
export interface BodyArt {
  src: string
  points: BodyPoints
  /** Width over height. */
  aspect: number
}

interface Props {
  status: Partial<Record<BodyPoint, JointStatus>>
  /** Extra words under a joint's label, e.g. "Supination 62°" or "2 movements". */
  notes?: Partial<Record<BodyPoint, string>>
  selected?: BodyPoint | null
  /** A joint to ring, e.g. while the pointer is on one of its rows elsewhere. */
  ringed?: BodyPoint | null
  onPick?: (point: BodyPoint) => void
  /** Labels with thin lines out to both sides (the patient page); off for small marks. */
  labels?: boolean
  size?: 'large' | 'small'
  /** 'upper' leaves out the legs, where no joint is marked. */
  view?: 'full' | 'upper'
  /** Which realistic body picture; the drawn figure is the fallback if it can't load. */
  figure?: BodyFigure
  art?: BodyArt
}

/** The figure's width in drawing units. */
const W = 400
/** Room for labels on each side of the figure, in the same units. */
const ROOM = 230
/** Labels reach into the figure's empty side up to this share of its width. */
const INNER = 0.15
const CROP = { full: 1, upper: 0.66 }
/** Space between stacked labels, in pixels. */
const LABEL_GAP = 4
/** Room between a label's inner edge and the figure's edge line, so a picked joint's halo is never under its own label. */
const LABEL_INSET = 22

/**
 * The patient's body, facing us: each joint marked with its status in words and colour. Their right
 * side is on the viewer's left, as when facing the patient. Tapping a joint picks it. In a
 * right-to-left page the figure is mirrored (seen from behind), so labels and joints stay together.
 */
export function BodyMap({ status, notes = {}, selected = null, ringed = null, onPick, labels = true, size = 'large', view = 'full', figure: chosen, art: given }: Props) {
  const onPage = useContext(BodyFigureContext)
  const figure = chosen ?? onPage
  const [failed, setFailed] = useState(false)
  const art = given ?? (failed ? undefined : figureArt(figure, size === 'small', import.meta.env.BASE_URL, SILHOUETTE_LOOK))
  const points = art?.points ?? SILHOUETTE_POINTS
  const aspect = art?.aspect ?? 0.5
  const H = W / aspect
  const VH = H * CROP[view]
  // A small mark keeps only the figure itself, so its dots can be seen.
  const tight = size === 'small' && !labels
  // The picture's hands reach near its edges, so its small mark keeps the whole width.
  const X0 = labels ? -ROOM : tight && !art ? 0.16 * W : 0
  const VW = labels ? W + 2 * ROOM : tight && !art ? 0.68 * W : W
  const { ref, width } = useWidth<HTMLDivElement>(520)
  const scale = width / VW
  const marked = (Object.keys(points) as BodyPoint[]).filter((p) => status[p] !== undefined)
  const dot = size === 'small' ? 28 : 10

  // Labels are stacked so they never overlap; their heights are measured once drawn.
  const labelEls = useRef(new Map<BodyPoint, HTMLElement>())
  const [heights, setHeights] = useState<Partial<Record<BodyPoint, number>>>({})
  // What can change a label's height: its words, and the width it wraps in.
  const wording = marked.map((p) => `${p}:${status[p]}:${notes[p] ?? ''}`).join('|')
  useLayoutEffect(() => {
    if (!labels) return
    const next: Partial<Record<BodyPoint, number>> = {}
    for (const [p, el] of labelEls.current) next[p] = el.offsetHeight
    setHeights((prev) => {
      const keys = Object.keys(next) as BodyPoint[]
      const same = keys.length === Object.keys(prev).length && keys.every((p) => next[p] === prev[p])
      return same ? prev : next
    })
  }, [labels, wording, width])
  const centre: Partial<Record<BodyPoint, number>> = {}
  if (labels) {
    for (const side of ['right', 'left'] as Side[]) {
      const column = marked.filter((p) => p.startsWith(side))
      const at = spreadLabels(
        column.map((p) => ({ y: points[p][1] * H * scale, h: heights[p] ?? 30 })),
        LABEL_GAP,
      )
      column.forEach((p, i) => (centre[p] = at[i]))
    }
  }
  const labelWidth = `${((ROOM + INNER * W - LABEL_INSET) / VW) * 100}%`
  // Labels pushed below the figure still belong to it: the plate grows to hold them.
  const lowest = Math.max(0, ...marked.map((p) => (centre[p] ?? 0) + (heights[p] ?? 0) / 2))
  const plateHeight = labels ? Math.max(width * (VH / VW), lowest) : undefined

  return (
    <div
      className={`bodymap ${size} ${view}`}
      role={onPick ? 'group' : 'img'}
      aria-label={labels ? 'Body map' : marked.map((p) => `${sideWord(p)} ${NAME[p.split('.')[1]].toLowerCase()} ${WORD[status[p]!].toLowerCase()}`).join(', ') || 'Body map'}
    >
      <div className="bodymap-plate" ref={ref} style={plateHeight ? { minHeight: plateHeight } : undefined}>
        <svg viewBox={`${X0} 0 ${VW} ${VH}`} aria-hidden="true">
          {art ? <image href={art.src} x={0} y={0} width={W} height={H} onError={() => setFailed(true)} /> : <Silhouette w={W} h={H} />}
          {labels &&
            marked.map((p) => {
              const [x, y] = points[p]
              const right = p.startsWith('right')
              const edge = right ? INNER * W - LABEL_INSET : (1 - INNER) * W + LABEL_INSET
              const ly = (centre[p] ?? y * H * scale) / scale
              const bend = edge + (right ? 16 : -16)
              const on = p === selected
              return <path key={`l-${p}`} className={`leader ${on ? 'on' : ''}`} d={`M ${x * W} ${y * H} L ${bend} ${ly} L ${edge} ${ly}`} />
            })}
          {marked.map((p) => {
            const s = status[p]!
            const [x, y] = points[p]
            return (
              <g key={p} className={`jt ${s} ${p === selected ? 'on' : ''}`} transform={`translate(${x * W} ${y * H})`}>
                {p === selected && <circle className="halo" r={dot + 7} />}
                {p === ringed && <circle className="ring" r={dot + 6} />}
                <circle className="dot" r={dot} />
              </g>
            )
          })}
        </svg>
        {/* No labels but a pick: each dot is its own button, a finger wide, over the drawn dot. */}
        {!labels &&
          onPick &&
          marked.map((p) => {
            const [x, y] = points[p]
            const style = { insetInlineStart: `${((x * W - X0) / VW) * 100}%`, top: `${((y * H) / VH) * 100}%` }
            return (
              <button
                key={`hit-${p}`}
                type="button"
                className={`jdot ${p === selected ? 'on' : ''}`}
                style={style}
                data-point={p}
                aria-pressed={p === selected}
                aria-label={`${sideWord(p)} ${NAME[p.split('.')[1]].toLowerCase()}, ${WORD[status[p]!].toLowerCase()}`}
                onClick={() => onPick(p)}
              />
            )
          })}
        {labels &&
          marked.map((p) => {
            const right = p.startsWith('right')
            const s = status[p]!
            const style = { top: `${centre[p] ?? 0}px`, width: labelWidth }
            const keep = (el: HTMLElement | null) => {
              if (el) labelEls.current.set(p, el)
              else labelEls.current.delete(p)
            }
            const className = `jlabel ${right ? 'r' : 'l'} ${p === selected ? 'on' : ''} ${p === ringed ? 'hov' : ''}`
            const label = (
              <>
                <span className="sr">{sideWord(p)} </span>
                <span className="jname">{NAME[p.split('.')[1]]}</span>
                <span className={`badge ${s}`}>{WORD[s]}</span>
                {notes[p] && <span className="jnote">{notes[p]}</span>}
              </>
            )
            return onPick ? (
              <button key={p} ref={keep} type="button" className={className} style={style} data-point={p} onClick={() => onPick(p)} aria-pressed={p === selected}>
                {label}
              </button>
            ) : (
              <span key={p} ref={keep} className={className} style={style} data-point={p}>
                {label}
              </span>
            )
          })}
      </div>
      {labels && (
        <div className="sides" aria-hidden="true">
          <span>Right</span>
          <span>Left</span>
        </div>
      )}
    </div>
  )
}

const sideWord = (p: BodyPoint) => ((p.split('.')[0] as Side) === 'right' ? 'Right' : 'Left')

/** A calm drawn figure, front view, used until a realistic picture is set. */
function Silhouette({ w, h }: { w: number; h: number }) {
  const s = (x: number, y: number) => `${x * w} ${y * h}`
  return (
    <g className="figure">
      <ellipse cx={0.5 * w} cy={0.075 * h} rx={0.075 * w} ry={0.05 * h} />
      <path d={`M ${s(0.46, 0.12)} L ${s(0.54, 0.12)} L ${s(0.55, 0.15)} L ${s(0.45, 0.15)} Z`} />
      <path
        d={`M ${s(0.36, 0.17)} Q ${s(0.5, 0.15)} ${s(0.64, 0.17)} L ${s(0.68, 0.2)} L ${s(0.62, 0.5)} L ${s(0.64, 0.56)} L ${s(0.62, 0.95)} L ${s(0.53, 0.95)} L ${s(0.5, 0.6)} L ${s(0.47, 0.95)} L ${s(0.38, 0.95)} L ${s(0.36, 0.56)} L ${s(0.38, 0.5)} L ${s(0.32, 0.2)} Z`}
      />
      <path d={`M ${s(0.33, 0.185)} L ${s(0.25, 0.39)} L ${s(0.22, 0.57)} L ${s(0.26, 0.6)} L ${s(0.31, 0.4)} L ${s(0.37, 0.23)} Z`} />
      <path d={`M ${s(0.67, 0.185)} L ${s(0.75, 0.39)} L ${s(0.78, 0.57)} L ${s(0.74, 0.6)} L ${s(0.69, 0.4)} L ${s(0.63, 0.23)} Z`} />
    </g>
  )
}

/** Joints in order, for lists beside the map. */
export const BODY_ORDER = BODY_JOINTS
