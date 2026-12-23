import { ARM } from '../elbow/elbowAngle'
import type { Side } from '../body/side'
import { SHOULDER_POINTS } from '../shoulder/shoulderAngle'
import {
  armOutTowardCamera,
  shoulderAdductionAbduction2D,
  shoulderExtension2D,
  shoulderFlexion2D,
  shoulderExternalRotation2D,
  shoulderInternalRotation2D,
} from '../shoulder/shoulderPlanes'
import type { MovementSpec, PoseText, PositionRule } from './types'

type ShoulderId =
  | 'shoulder-flexion'
  | 'shoulder-extension'
  | 'shoulder-abduction'
  | 'shoulder-external-rotation'
  | 'shoulder-internal-rotation'

const ARM_DOWN: PoseText = {
  title: 'Arm down by your side',
  how: 'Let your arm hang straight down and hold still.',
  spoken: 'Let your arm hang straight down, and hold still.',
  result: 'Arm down',
}

/**
 * Adduction/abduction starts from the anatomical position, palm forward (Pedretti makes the
 * exception only for flexion). Turning the arm outward lets it go all the way up.
 */
const ARM_DOWN_PALM_FORWARD: PoseText = {
  title: 'Arm down by your side, palm forward',
  how: 'Let your arm hang straight down with your palm facing forward, and hold still.',
  spoken: 'Let your arm hang straight down with your palm facing forward, and hold still.',
  result: 'Arm down',
}

const FOREARM_FORWARD: PoseText = {
  title: 'Arm out, forearm forward',
  how: 'Raise your arm out to the side to shoulder height, pointing at the camera. Bend your elbow so your forearm points forward, and hold still.',
  spoken: 'Raise your arm out to the side to shoulder height, pointing at the camera. Bend your elbow so your forearm points forward, and hold still.',
  result: 'Forearm forward',
}

const ARM_OUT: PositionRule = {
  id: 'arm-out',
  label: 'Arm out at shoulder height, toward the camera',
  fix: 'Raise your arm out to the side to shoulder height, pointing at the camera',
  ok: armOutTowardCamera,
}

/** Hip, shoulder, elbow, wrist: the trunk line and the whole arm. */
const shoulderChain = (side: Side) => {
  const { hip, shoulder, elbow } = SHOULDER_POINTS[side]
  return [hip, shoulder, elbow, ARM[side].wrist]
}

/**
 * Hip, shoulder, elbow: just what the angle uses. An arm moved across the body can hide the
 * wrist; on labeled photos this measured 117 of 136 arms instead of 99, at the same error.
 */
const upperArmChain = (side: Side) => {
  const { hip, shoulder, elbow } = SHOULDER_POINTS[side]
  return [hip, shoulder, elbow]
}

const RAISE_LIMITS = { maxStart: 45, minChange: 60, minEndAlone: 90 }
const ROTATION_LIMITS = { maxStart: 30, minChange: 30, minEndAlone: 45 }

/**
 * With the upper arm pointing at the camera the model is often unsure of the elbow (and the wrist)
 * though it puts them in the right place: in a dark sleeve the elbow scored a median 0.43–0.47, so a
 * 0.5 limit kept 3–26% of frames. At 0.3 those false "Show your whole arm" went 100/100/169 → 1/0/0;
 * on Panoptic, frames really out of view let through rose 1.2% → 1.8%.
 */
const rotationLowerLimits = (side: Side) => ({ [SHOULDER_POINTS[side].elbow]: 0.3, [ARM[side].wrist]: 0.3 })

const common = { measured: shoulderChain, required: shoulderChain, headroom: false }

// Normal adult ranges: American Academy of Orthopaedic Surgeons; the same values as the
// Pedretti OT recording form (Fig. 7-5).
export const SHOULDER_MOVEMENTS: Record<ShoulderId, MovementSpec> = {
  'shoulder-flexion': {
    ...common,
    ...RAISE_LIMITS,
    id: 'shoulder-flexion',
    name: 'Shoulder flexion',
    view: 'side',
    angle: shoulderFlexion2D,
    needsFacing: true,
    headroom: true,
    start: ARM_DOWN,
    end: {
      title: 'Raise your arm forward',
      how: 'Keep it straight, raise it forward and up as high as you can, and hold still.',
      spoken: 'Keep your arm straight. Raise it forward and up as high as you can, and hold still.',
      result: 'Highest',
    },
    normal: { start: 0, end: 180, source: 'AAOS' },
    figure: 'shoulder-side',
  },
  'shoulder-extension': {
    ...common,
    id: 'shoulder-extension',
    measured: upperArmChain,
    required: upperArmChain,
    name: 'Shoulder extension',
    view: 'side',
    angle: shoulderExtension2D,
    needsFacing: true,
    start: ARM_DOWN,
    end: {
      title: 'Move your arm backward',
      how: 'Keep it straight and stand tall. Move it back as far as you can, and hold still.',
      spoken: 'Keep your arm straight and stand tall. Move it back as far as you can, and hold still.',
      result: 'Furthest back',
    },
    maxStart: 30,
    minChange: 20,
    minEndAlone: 25,
    normal: { start: 0, end: 60, source: 'AAOS' },
    figure: 'shoulder-back',
  },
  // One movement: up is abduction, back down is adduction, on the same 0–180 scale. Across the
  // body (hyperadduction) and past straight up (hyperabduction) aren't measured.
  'shoulder-abduction': {
    ...common,
    ...RAISE_LIMITS,
    id: 'shoulder-abduction',
    name: 'Shoulder adduction/abduction',
    view: 'front',
    angle: shoulderAdductionAbduction2D,
    headroom: true,
    start: ARM_DOWN_PALM_FORWARD,
    end: {
      title: 'Raise your arm out to the side',
      how: 'Keep it straight and your palm facing forward. Raise it out to the side and up as high as you can, and hold still.',
      spoken: 'Keep your arm straight and your palm facing forward. Raise it out to the side and up as high as you can, and hold still.',
      result: 'Highest',
    },
    // A resting arm's start varies a few degrees either way, so only a start over 15° is a limitation.
    normal: { start: 0, end: 180, source: 'AAOS', startTolerance: 15 },
    figure: 'shoulder-front',
  },
  'shoulder-external-rotation': {
    ...common,
    ...ROTATION_LIMITS,
    id: 'shoulder-external-rotation',
    name: 'Shoulder external rotation',
    view: 'side',
    angle: shoulderExternalRotation2D,
    needsFacing: true,
    remembersFacing: true,
    lowerLimits: rotationLowerLimits,
    positions: [ARM_OUT],
    start: FOREARM_FORWARD,
    end: {
      title: 'Turn your forearm up',
      how: 'Keep your elbow where it is. Turn your forearm up and back as far as you can, and hold still.',
      spoken: 'Keep your elbow where it is. Turn your forearm up and back as far as you can, and hold still.',
      result: 'Turned up most',
    },
    normal: { start: 0, end: 90, source: 'AAOS' },
    figure: 'shoulder-turn-up',
  },
  'shoulder-internal-rotation': {
    ...common,
    ...ROTATION_LIMITS,
    id: 'shoulder-internal-rotation',
    name: 'Shoulder internal rotation',
    view: 'side',
    angle: shoulderInternalRotation2D,
    needsFacing: true,
    remembersFacing: true,
    lowerLimits: rotationLowerLimits,
    positions: [ARM_OUT],
    start: FOREARM_FORWARD,
    end: {
      title: 'Turn your forearm down',
      how: 'Keep your elbow where it is. Turn your forearm down and back as far as you can, and hold still.',
      spoken: 'Keep your elbow where it is. Turn your forearm down and back as far as you can, and hold still.',
      result: 'Turned down most',
    },
    normal: { start: 0, end: 70, source: 'AAOS' },
    figure: 'shoulder-turn-down',
  },
}
