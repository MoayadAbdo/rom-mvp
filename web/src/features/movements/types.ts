import type { Point3D } from '../../geometry/types'
import type { Side } from '../body/side'

export type MovementId =
  | 'elbow-flexion'
  | 'shoulder-flexion'
  | 'shoulder-extension'
  | 'shoulder-abduction'
  | 'shoulder-adduction'
  | 'shoulder-external-rotation'
  | 'shoulder-internal-rotation'
export type View = 'side' | 'front'
/** Each movement is measured at two held poses: where it starts and as far as it goes. */
export type Pose = 'start' | 'end'
export type Figure =
  | 'elbow'
  | 'shoulder-side'
  | 'shoulder-back'
  | 'shoulder-front'
  | 'shoulder-across'
  | 'shoulder-turn-up'
  | 'shoulder-turn-down'

export interface PoseText {
  title: string
  how: string
  spoken: string
  /** Label for this reading in the results. */
  result: string
}

/** A body position the movement needs besides the camera setup, e.g. the arm out at shoulder height. */
export interface PositionRule {
  label: string
  fix: string
  ok(image: Point3D[], side: Side, aspect: number): boolean
}

export interface MovementSpec {
  id: MovementId
  name: string
  view: View
  /** Angle in degrees from picture points. aspect = picture width ÷ height. */
  angle(image: Point3D[], side: Side, aspect: number): number
  /** The model's 3D guess of the same angle, for comparison only. */
  angle3d?(world: Point3D[], side: Side): number
  /** Points the angle is made from, also highlighted on the video (drawn in order). */
  measured(side: Side): number[]
  /** Points that must be seen and inside the picture. */
  required(side: Side): number[]
  /** Needs space above the head for a raised arm. */
  headroom: boolean
  /** The angle's direction depends on which way the person faces, told from the nose. */
  needsFacing?: boolean
  position?: PositionRule
  start: PoseText
  end: PoseText
  /** The start pose only counts below this angle. */
  maxStart: number
  /** The end pose only counts this far past the start reading. */
  minChange: number
  /** ...or above this when the start step was skipped. */
  minEndAlone: number
  /** Typical adult range; null when the reference form lists none. */
  normal: { start: number; end: number; source: string } | null
  figure: Figure
}
