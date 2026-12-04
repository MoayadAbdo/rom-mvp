import { FINGER_MOVEMENT_ORDER } from './fingerMovements'
import type { Figure, MovementId } from './types'

export type JointId = 'shoulder' | 'elbow' | 'forearm' | 'wrist' | 'thumb' | 'fingers'

export interface Joint {
  id: JointId
  name: string
  /** What it measures, in the textbook's words. */
  covers: string
  /** Movements in the app, in the recording form's order; empty = coming soon. */
  movements: MovementId[]
  figure?: Figure
}

// Order of the OT recording form (Pedretti, Fig. 7-5).
export const JOINTS: Joint[] = [
  {
    id: 'shoulder',
    name: 'Shoulder',
    covers: 'Flexion, extension, abduction, adduction, internal and external rotation',
    movements: [
      'shoulder-flexion',
      'shoulder-extension',
      'shoulder-abduction',
      'shoulder-adduction',
      'shoulder-internal-rotation',
      'shoulder-external-rotation',
    ],
    figure: 'shoulder-front',
  },
  { id: 'elbow', name: 'Elbow', covers: 'Flexion–extension', movements: ['elbow-flexion'], figure: 'elbow' },
  {
    id: 'forearm',
    name: 'Forearm',
    covers: 'Supination, pronation',
    movements: ['forearm-supination', 'forearm-pronation'],
    figure: 'forearm-sup',
  },
  {
    id: 'wrist',
    name: 'Wrist',
    covers: 'Flexion, extension, ulnar and radial deviation',
    movements: ['wrist-flexion', 'wrist-extension', 'wrist-ulnar-deviation', 'wrist-radial-deviation'],
    figure: 'wrist-up-ulnar',
  },
  { id: 'thumb', name: 'Thumb', covers: 'MP and IP flexion–extension', movements: ['thumb-mp', 'thumb-ip'], figure: 'thumb-mp' },
  {
    id: 'fingers',
    name: 'Fingers',
    covers: 'MP flexion, PIP and DIP flexion–extension',
    movements: FINGER_MOVEMENT_ORDER.filter((m) => !m.startsWith('thumb')),
    figure: 'finger-pip',
  },
]

/**
 * Built but still being tested: hidden unless the address has ?dev=1. Forearm: not yet tried on a real
 * person (fist seen end-on, and the knuckle line's tilt against the wrist). Fingers and thumb:
 * bent middle, ring and little fingers read wrong (the hidden fingers), thumb ICC under 0.75.
 */
export const IN_DEVELOPMENT: MovementId[] = [
  'forearm-supination',
  'forearm-pronation',
  ...FINGER_MOVEMENT_ORDER,
]

/** The joint's movements the app offers: in-development ones only with ?dev=1. */
export function offered(joint: Joint, search: string): MovementId[] {
  const dev = new URLSearchParams(search).get('dev') === '1'
  return joint.movements.filter((m) => dev || !IN_DEVELOPMENT.includes(m))
}

export const jointById = (id: string | null) => JOINTS.find((j) => j.id === id && j.movements.length > 0) ?? null

/** The joint a movement belongs to. */
export const jointOf = (movement: string | null) => JOINTS.find((j) => j.movements.includes(movement as MovementId)) ?? null

/**
 * Which joint the address opens: ?joint=wrist, or the joint of ?movement=… (older links).
 * Null = the home screen, also when none of the joint's movements are offered yet.
 */
export function jointFromAddress(search: string): Joint | null {
  const q = new URLSearchParams(search)
  const joint = jointById(q.get('joint')) ?? jointOf(q.get('movement'))
  return joint && offered(joint, search).length > 0 ? joint : null
}
