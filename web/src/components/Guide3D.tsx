import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react'
import type { Side } from '../features/body/side'
import type { Figure, Pose } from '../features/movements/types'
import type { GuideMode, GuideScene, LabelSpot } from '../guide3d'
import { MoveGuide } from './MoveGuide'
import { has3D, type Figure3D } from '../features/guide3d/setups'

interface Props {
  figure: Figure
  /** Plays this pose's movement once and stops on it. Without pose or range: the setup, then the whole movement. */
  pose?: Pose
  /** Shows a measured range, with the arm at its end. */
  range?: { start: number; end: number }
  /** Typical end of the range, drawn faintly. */
  normalEnd?: number | null
  /** The arm being measured. */
  side?: Side
  /** Changing it plays the demo again. */
  replay?: number
  /** Just the start position, still (a skipped step in the results). */
  rest?: boolean
}

type Engine = typeof import('../guide3d')
let engine: Promise<Engine> | null = null
const loadEngine = () => (engine ??= import('../guide3d'))

let webgl: boolean | null = null
/** WebGL check, once per page; ?guide=2d keeps the flat figures (to compare). */
function canDraw3D(): boolean {
  if (new URLSearchParams(location.search).get('guide') === '2d') return false
  if (webgl === null) {
    try {
      const gl = document.createElement('canvas').getContext('webgl2')
      webgl = gl !== null
      gl?.getExtension('WEBGL_lose_context')?.loseContext()
    } catch {
      webgl = false
    }
  }
  return webgl
}

const modeOf = (pose?: Pose, range?: Props['range'], rest = false): GuideMode =>
  range ? { kind: 'range', ...range } : rest ? { kind: 'rest' } : pose ? { kind: 'demo', pose } : { kind: 'whole' }

function describe(mode: GuideMode): string {
  if (mode.kind === 'range') return `Measured range ${Math.round(mode.start)} to ${Math.round(mode.end)} degrees`
  if (mode.kind === 'demo') return `Demo: ${mode.pose === 'start' ? 'starting position' : 'move as far as you can'}`
  if (mode.kind === 'rest') return 'Starting position'
  return 'How to set up the camera and move. Drag to turn.'
}

/**
 * 3D demo of a movement: the person in the setup, the phone, the measured arm in amber.
 * Loads three.js and the model only when shown; the flat figure stands in while loading and
 * whenever 3D can't be drawn (no WebGL, model failed to load, lost graphics context).
 */
export function Guide3D(props: Props) {
  const { figure } = props
  if (!has3D(figure)) return <MoveGuide figure={figure} pose={props.pose} range={props.range} normalEnd={props.normalEnd} />
  return <Guide3DScene {...props} figure={figure} />
}

function Guide3DScene({ figure, pose, range, normalEnd = null, side = 'right', replay = 0, rest = false }: Props & { figure: Figure3D }) {
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>(() => (canDraw3D() ? 'loading' : 'failed'))
  const [label, setLabel] = useState<LabelSpot | null>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const sceneRef = useRef<GuideScene | null>(null)
  const pressed = useRef<{ x: number; y: number } | null>(null)
  const mode = modeOf(pose, range, rest)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    let cancelled = false
    let scene: GuideScene | null = null
    const lost = () => {
      scene?.dispose()
      sceneRef.current = null
      setState('failed')
    }
    canvas.addEventListener('webglcontextlost', lost)
    loadEngine()
      .then(async ({ GuideScene, loadPersonTemplate }) => {
        const template = await loadPersonTemplate()
        if (cancelled) return
        const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        scene = new GuideScene(canvas, template, { reducedMotion, onLabel: setLabel })
        const box = boxRef.current!.getBoundingClientRect()
        scene.resize(box.width, box.height)
        sceneRef.current = scene
        setState('ready')
      })
      .catch(() => !cancelled && setState('failed'))
    return () => {
      cancelled = true
      canvas.removeEventListener('webglcontextlost', lost)
      scene?.dispose()
      sceneRef.current = null
    }
  }, [])

  const rangeStart = range?.start
  const rangeEnd = range?.end
  useEffect(() => {
    if (state !== 'ready') return
    const mode = modeOf(pose, rangeStart !== undefined && rangeEnd !== undefined ? { start: rangeStart, end: rangeEnd } : undefined, rest)
    sceneRef.current?.show({ figure, side, mode, normalEnd, framing: mode.kind === 'whole' ? 'setup' : 'move' })
  }, [state, figure, side, pose, rangeStart, rangeEnd, normalEnd, rest])

  useEffect(() => {
    if (replay) sceneRef.current?.replay()
  }, [replay])

  useEffect(() => {
    const box = boxRef.current
    if (state !== 'ready' || !box) return
    const watch = new ResizeObserver(([entry]) => sceneRef.current?.resize(entry.contentRect.width, entry.contentRect.height))
    watch.observe(box)
    return () => watch.disconnect()
  }, [state])

  if (state === 'failed') return <MoveGuide figure={figure} pose={pose} range={range} normalEnd={normalEnd} />

  // A tap replays; a drag only turns the view (and must not reach a replay button around it).
  const onPointerDown = (e: PointerEvent) => (pressed.current = { x: e.clientX, y: e.clientY })
  const onClick = (e: MouseEvent) => {
    const start = pressed.current
    if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 6) {
      e.stopPropagation()
      e.preventDefault()
      return
    }
    if (mode.kind === 'demo' || mode.kind === 'whole') sceneRef.current?.replay()
  }

  return (
    <div
      ref={boxRef}
      className={`guide3d guide3d-${mode.kind}`}
      role="img"
      aria-label={describe(mode)}
      onPointerDown={onPointerDown}
      onClick={onClick}
    >
      {state === 'loading' && <MoveGuide figure={figure} pose={pose} range={range} normalEnd={normalEnd} />}
      <canvas ref={canvasRef} className={state === 'ready' ? 'guide3d-canvas' : 'guide3d-canvas waiting'} />
      {state === 'ready' && label && (
        <span className="guide3d-label" style={{ transform: `translate(${label.x}px, ${label.y}px) translate(-50%, -125%)` }}>
          {label.text}
        </span>
      )}
    </div>
  )
}
