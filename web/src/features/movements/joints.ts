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
  { id: 'forearm', name: 'Forearm', covers: 'Supination, pronation', movements: [] },
  {
    id: 'wrist',
    name: 'Wrist',
    covers: 'Ulnar and radial deviation (flexion and extension soon)',
    movements: ['wrist-flexion', 'wrist-extension', 'wrist-ulnar-deviation', 'wrist-radial-deviation'],
    figure: 'wrist-up-ulnar',
  },
  { id: 'thumb', name: 'Thumb', covers: 'MP and IP flexion–extension', movements: [] },
  { id: 'fingers', name: 'Fingers', covers: 'MP, PIP and DIP flexion–extension', movements: [] },
]

/**
 * Built but still being tested: hidden unless the address has ?dev=1 (live tests showed the hand
 * turning mid-bend still interrupts the hold).
 */
export const IN_DEVELOPMENT: MovementId[] = ['wrist-flexion', 'wrist-extension']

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
 * Null = the home screen.
 */
export function jointFromAddress(search: string): Joint | null {
  const q = new URLSearchParams(search)
  return jointById(q.get('joint')) ?? jointOf(q.get('movement'))
}
