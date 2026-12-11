import type { Side } from '../body/side'
import type { JointId } from '../movements/joints'

/** The joints the body map shows, each on both sides. */
export const BODY_JOINTS = ['shoulder', 'elbow', 'forearm', 'wrist', 'hand'] as const
export type BodyJoint = (typeof BODY_JOINTS)[number]
export type BodyPoint = `${Side}.${BodyJoint}`

/** What the map says about a joint, always in words as well as colour. */
export type JointStatus = 'limited' | 'normal' | 'not-measured' | 'picked' | 'add'

/** The app's joints (screens and movements) for each point on the body. Fingers, thumb and the hand test sit on the hand. */
export const JOINTS_AT: Record<BodyJoint, JointId[]> = {
  shoulder: ['shoulder'],
  elbow: ['elbow'],
  forearm: ['forearm'],
  wrist: ['wrist'],
  hand: ['fingers', 'thumb', 'hand'],
}

/** The body point an app joint belongs to. */
export function bodyJointOf(joint: JointId): BodyJoint {
  return (Object.keys(JOINTS_AT) as BodyJoint[]).find((b) => JOINTS_AT[b].includes(joint)) ?? 'hand'
}

/**
 * Where each joint sits on the front-view figure, as fractions of the picture (x, y). The person
 * faces us, so their right side is on the viewer's left. A realistic picture brings its own points.
 */
export type BodyPoints = Record<BodyPoint, [number, number]>

export const SILHOUETTE_POINTS: BodyPoints = {
  'right.shoulder': [0.34, 0.205],
  'right.elbow': [0.29, 0.385],
  'right.forearm': [0.275, 0.45],
  'right.wrist': [0.26, 0.52],
  'right.hand': [0.25, 0.575],
  'left.shoulder': [0.66, 0.205],
  'left.elbow': [0.71, 0.385],
  'left.forearm': [0.725, 0.45],
  'left.wrist': [0.74, 0.52],
  'left.hand': [0.75, 0.575],
}
