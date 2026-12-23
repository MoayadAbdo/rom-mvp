import type { Point3D } from '../../geometry/types'
import type { Side } from '../body/side'

export type MovementId =
  | 'elbow-flexion'
  | 'forearm-supination'
  | 'forearm-pronation'
  | 'shoulder-flexion'
  | 'shoulder-extension'
  | 'shoulder-abduction'
  | 'shoulder-external-rotation'
  | 'shoulder-internal-rotation'
  | 'wrist-flexion'
  | 'wrist-extension'
  | 'wrist-ulnar-deviation'
  | 'wrist-radial-deviation'
  | FingerMovementId
export type FingerName = 'index' | 'middle' | 'ring' | 'little'
/** One movement per finger joint (MP, PIP, DIP) and thumb joint (MP, IP), as on the recording form. */
export type FingerMovementId = `${FingerName}-${'mp' | 'pip' | 'dip'}` | 'thumb-mp' | 'thumb-ip'
/**
 * How the person stands to the camera; 'hand' = only the forearm and hand matter;
 * 'end-on' = facing the camera with the forearm pointing at it (forearm rotation);
 * 'fingers' = the hand close to the camera (the forearm may leave the picture).
 */
export type View = 'side' | 'front' | 'hand' | 'end-on' | 'fingers'
/** Wrist setups to compare: forearm on the table (textbook), or upright with the camera in front. */
export type WristSetup = 'table' | 'upright'
/** Each movement is measured at two held poses: where it starts and as far as it goes. */
export type Pose = 'start' | 'end'
export type Figure =
  | 'elbow'
  | 'forearm-sup'
  | 'forearm-pron'
  | 'shoulder-side'
  | 'shoulder-back'
  | 'shoulder-front'
  | 'shoulder-turn-up'
  | 'shoulder-turn-down'
  | 'wrist-up-flex'
  | 'wrist-up-ext'
  | 'wrist-up-ulnar'
  | 'wrist-up-radial'
  | 'wrist-table-flex'
  | 'wrist-table-ext'
  | 'wrist-table-ulnar'
  | 'wrist-table-radial'
  | 'finger-mp'
  | 'finger-pip'
  | 'finger-dip'
  | 'finger-point'
  | 'finger-open'
  | 'finger-curl'
  | 'finger-fist'
  | 'thumb-mp'
  | 'thumb-ip'
  | 'thumb-bend'

export interface PoseText {
  title: string
  how: string
  spoken: string
  /** Label for this reading in the results. */
  result: string
}

/** A body position the movement needs besides the camera setup, e.g. the arm out at shoulder height. */
export interface PositionRule {
  /** Short name, unique within a movement. */
  id: string
  label: string
  fix: string
  ok(image: Point3D[], side: Side, aspect: number): boolean
}

export interface MovementSpec {
  id: MovementId
  name: string
  view: View
  /** Angle in degrees from picture points. aspect = picture width ÷ height. */
  /** `facing`, when given, is the remembered facing (see remembersFacing); otherwise the angle reads it from the nose. */
  angle(image: Point3D[], side: Side, aspect: number, facing?: 1 | -1 | null): number
  /** The model's 3D guess of the same angle, for comparison only. */
  angle3d?(world: Point3D[], side: Side): number
  /** Points the angle is made from, also highlighted on the video (drawn in order). */
  measured(side: Side): number[]
  /** Points that must be seen and inside the picture. */
  required(side: Side): number[]
  /** A lower score limit for some required landmarks (by landmark number), where the model is often unsure but right. */
  lowerLimits?(side: Side): Partial<Record<number, number>>
  /** Needs space above the head for a raised arm. */
  headroom: boolean
  /** The angle's direction depends on which way the person faces, told from the nose. */
  needsFacing?: boolean
  /** Keep the last facing while the nose can't be told (features/body/facingMemory). */
  remembersFacing?: boolean
  positions?: PositionRule[]
  /** Runs the hand model too (its points follow the body's in the picture-point list). */
  usesHand?: boolean
  /** Elbow: refuse a bend toward the camera (the arm looks short against its straight length). */
  checksBend?: boolean
  /** How to stand or sit, shown before starting; defaults from the view. */
  stance?: string
  start: PoseText
  end: PoseText
  /** The start pose only counts below this angle. */
  maxStart: number
  /** The end pose only counts this far past the start reading. */
  minChange: number
  /** ...or above this when the start step was skipped. */
  minEndAlone: number
  /** The resting arm's own reading is taken as 0° (see features/rom/restZero). */
  zeroAtRest?: boolean
  /** Typical adult range; null when the reference form lists none. */
  normal: { start: number; end: number; source: string; startTolerance?: number } | null
  figure: Figure
}
