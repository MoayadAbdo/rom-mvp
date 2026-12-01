import { ARM, elbowFlexion2D, elbowFlexion3D } from '../elbow/elbowAngle'
import { SHOULDER_MOVEMENTS } from './shoulderMovements'
import type { MovementId, MovementSpec } from './types'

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
    start: {
      title: 'Straighten your arm',
      how: 'Let it hang fully straight and hold still.',
      spoken: 'Straighten your arm fully, and hold still.',
      result: 'Straightest',
    },
    end: {
      title: 'Bend your elbow',
      how: 'Bend it as far as you can and hold still.',
      spoken: 'Bend your elbow as far as you can, and hold still.',
      result: 'Most bent',
    },
    maxStart: 60,
    minChange: 30,
    minEndAlone: 60,
    normal: { start: 0, end: 150, source: 'AAOS' },
    figure: 'elbow',
  },
  ...SHOULDER_MOVEMENTS,
}

// Same order as the OT recording form (Pedretti, Fig. 7-5).
export const MOVEMENT_ORDER: MovementId[] = [
  'shoulder-flexion',
  'shoulder-extension',
  'shoulder-abduction',
  'shoulder-adduction',
  'shoulder-internal-rotation',
  'shoulder-external-rotation',
  'elbow-flexion',
]

/** Starting movement: ?movement=shoulder-flexion in the address picks one. */
export function initialMovement(search: string): MovementId {
  const wanted = new URLSearchParams(search).get('movement')
  return wanted && wanted in MOVEMENTS ? (wanted as MovementId) : 'elbow-flexion'
}
