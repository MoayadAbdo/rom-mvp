import type { Side } from '../features/body/side'
import type { Framing } from '../features/guide3d/setups'
import type { HandEdge } from '../features/fingers/fingerAngle'
import type { FingerName, Figure, Pose } from '../features/movements/types'

/** A demo of one pose, the whole movement (intro), a measured range (results), or the start, still. */
export type GuideMode =
  | { kind: 'demo'; pose: Pose }
  | { kind: 'whole' }
  | { kind: 'range'; start: number; end: number }
  | { kind: 'rest' }

export interface GuideView {
  figure: Figure
  /** For finger joints: which finger (index when not given), and which edge faces the phone. */
  finger?: FingerName
  edge?: HandEdge
  side: Side
  mode: GuideMode
  /** Typical end of the range, drawn faintly; null = none listed. */
  normalEnd: number | null
  framing: Framing
}

/** Where the distance label goes, in canvas pixels. */
export interface LabelSpot {
  x: number
  y: number
  text: string
}
