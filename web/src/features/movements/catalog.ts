import { ARM, elbowFlexion2D, elbowFlexion3D } from '../elbow/elbowAngle'
import { FOREARM_MOVEMENTS } from './forearmMovements'
import { FINGER_MOVEMENT_ORDER, FINGER_MOVEMENTS } from './fingerMovements'
import { SHOULDER_MOVEMENTS } from './shoulderMovements'
import type { MovementId, MovementSpec, WristSetup } from './types'
import { isWrist, WRIST_MOVEMENTS } from './wristMovements'

const HIP = { left: 23, right: 24 } as const

// Normal adult ranges: American Academy of Orthopaedic Surgeons.
export const MOVEMENTS: Record<MovementId, MovementSpec> = {
  'elbow-flexion': {
    id: 'elbow-flexion',
    name: 'Elbow flexion–extension',
    view: 'side',
    angle: elbowFlexion2D,
    angle3d: elbowFlexion3D,
    measured: (side) => [ARM[side].shoulder, ARM[side].elbow, ARM[side].wrist],
    required: (side) => [ARM[side].shoulder, ARM[side].elbow, ARM[side].wrist, HIP[side]],
    headroom: false,
    checksBend: true,
    start: {
      title: 'Straighten your arm',
      how: 'Let it hang fully straight and hold still.',
      spoken: 'Straighten your arm fully, and hold still.',
      result: 'Straightest',
    },
    end: {
      title: 'Bend your elbow',
      how: 'Keep your elbow at your side and bend it straight forward as far as you can, and hold still.',
      spoken: 'Keep your elbow at your side. Bend it straight forward as far as you can, and hold still.',
      result: 'Most bent',
    },
    maxStart: 60,
    minChange: 30,
    minEndAlone: 60,
    normal: { start: 0, end: 150, source: 'AAOS' },
    figure: 'elbow',
  },
  ...SHOULDER_MOVEMENTS,
  ...FOREARM_MOVEMENTS,
  ...WRIST_MOVEMENTS.upright,
  ...FINGER_MOVEMENTS,
}

// Same order as the OT recording form (Pedretti, Fig. 7-5).
export const MOVEMENT_ORDER: MovementId[] = [
  'shoulder-flexion',
  'shoulder-extension',
  'shoulder-abduction',
  'shoulder-internal-rotation',
  'shoulder-external-rotation',
  'elbow-flexion',
  'forearm-supination',
  'forearm-pronation',
  'wrist-flexion',
  'wrist-extension',
  'wrist-ulnar-deviation',
  'wrist-radial-deviation',
  ...FINGER_MOVEMENT_ORDER,
]

/** Starting movement within a joint: ?movement=… in the address if it belongs to it, else the joint's first. */
export function initialMovement(search: string, movements: MovementId[]): MovementId {
  const wanted = new URLSearchParams(search).get('movement') as MovementId | null
  return wanted && movements.includes(wanted) ? wanted : movements[0]
}

/** The movement as measured in the chosen wrist setup (other movements have one setup). */
export const movementSpec = (id: MovementId, setup: WristSetup): MovementSpec => (isWrist(id) ? WRIST_MOVEMENTS[setup][id] : MOVEMENTS[id])

/** Wrist setup: ?wrist=table in the address picks the textbook one; upright is the default. */
export function initialWristSetup(search: string): WristSetup {
  return new URLSearchParams(search).get('wrist') === 'table' ? 'table' : 'upright'
}
