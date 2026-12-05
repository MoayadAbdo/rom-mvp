import type { Figure } from '../features/movements/types'
import { at, type FigureSpec, type Point } from './figureSpec'

type FingerFigure = Extract<Figure, `finger-${string}` | `thumb-${string}`>

/**
 * A finger seen from the side, pointing up, palm to the left: the metacarpal (wrist → knuckle)
 * and the finger bones before the measured joint stay still; the rest bends toward the palm.
 */
const WRIST: Point = { x: 104, y: 222 }
const BONES = [78, 44, 27, 22] // metacarpal, then the three finger bones
const chain = BONES.reduce<Point[]>((pts, len) => [...pts, { x: WRIST.x, y: pts[pts.length - 1].y - len }], [WRIST])
const SIDE_HAND =
  // Palm seen edge-on, with the forearm below it and the thumb resting on the palm side.
  'M 92 132 Q 84 140 84 160 L 86 214 Q 90 228 104 228 Q 118 228 120 214 L 120 146 Q 118 132 106 132 Z ' +
  'M 96 228 L 96 250 L 114 250 L 114 228 Z M 86 196 Q 70 176 72 150 Q 74 140 80 146 Q 84 168 92 182 Z'

/** The PIP and DIP figures zoom in on the finger, so the short bones stay easy to see. */
const FINGER_VIEW = { 1: '0 0 200 250', 2: '24 14 160 200', 3: '44 12 120 150' }

function fingerFigure(joint: 1 | 2 | 3, end: number): FigureSpec {
  const moving = BONES.slice(joint).reduce((a, b) => a + b, 0)
  return {
    body: 'none',
    stillAsBody: 'finger',
    outline: SIDE_HAND,
    viewBox: FINGER_VIEW[joint],
    pivot: chain[joint],
    upperArm: chain.slice(0, joint + 1),
    length: moving,
    // Dots on the finger joints the moving part carries along.
    jointsAt: BONES.slice(joint, -1).map((_, i) => BONES.slice(joint, joint + i + 1).reduce((a, b) => a + b, 0)),
    demo: { start: [45, 0], end: [0, end] },
    radius: joint === 1 ? 30 : joint === 2 ? 22 : 15,
    zero: 180,
    direction: 1,
  }
}

/**
 * The thumb with the palm toward the camera: it bends across the palm, toward the little finger.
 * The first metacarpal leans out from the wrist; the thumb bones continue its line when straight.
 */
const THUMB_BASE: Point = { x: 124, y: 196 }
const THUMB_LEAN = 150 // the thumb's line, drawn up and out to the right
const THUMB_BONES = [48, 30, 24] // metacarpal, then the two thumb bones
const thumbChain = THUMB_BONES.reduce<Point[]>((pts, len) => [...pts, at(pts[pts.length - 1], THUMB_LEAN, len)], [THUMB_BASE])
const FRONT_HAND =
  // Palm facing the viewer, fingers up (little finger on the left, index next to the thumb), forearm below.
  'M 66 120 Q 66 108 78 108 L 122 108 Q 132 108 132 120 L 130 188 Q 126 210 100 210 Q 72 210 68 188 Z ' +
  'M 67 114 L 67 80 Q 67 72 74 72 Q 81 72 81 80 L 81 110 Z M 83 110 L 83 56 Q 83 48 91 48 Q 99 48 99 56 L 99 110 Z ' +
  'M 101 110 L 101 48 Q 101 40 109 40 Q 117 40 117 48 L 117 110 Z M 119 110 L 119 60 Q 119 52 125.5 52 Q 132 52 132 60 L 131 116 Z ' +
  'M 84 208 L 84 250 L 116 250 L 116 208 Z'

function thumbFigure(joint: 1 | 2, end: number): FigureSpec {
  return {
    body: 'none',
    stillAsBody: 'finger',
    outline: FRONT_HAND,
    viewBox: joint === 1 ? '0 0 200 250' : '64 34 144 180',
    pivot: thumbChain[joint],
    upperArm: thumbChain.slice(0, joint + 1),
    length: THUMB_BONES.slice(joint).reduce((a, b) => a + b, 0),
    jointsAt: joint === 1 ? [THUMB_BONES[1]] : [],
    demo: { start: [35, 0], end: [0, end] },
    radius: joint === 1 ? 22 : 15,
    zero: THUMB_LEAN,
    direction: 1,
  }
}

// Demo end poses near the typical range (Pedretti: MP 90, PIP 100, DIP 90, thumb MP 50, IP 80).
export const FINGER_FIGURES: Record<FingerFigure, FigureSpec> = {
  'finger-mp': fingerFigure(1, 85),
  'finger-pip': fingerFigure(2, 95),
  'finger-dip': fingerFigure(3, 80),
  'finger-point': fingerFigure(2, 95),
  'finger-open': fingerFigure(1, 85),
  'finger-curl': fingerFigure(2, 95),
  'finger-fist': fingerFigure(2, 95),
  'thumb-mp': thumbFigure(1, 50),
  'thumb-ip': thumbFigure(2, 75),
  'thumb-bend': thumbFigure(1, 50),
}
