import { fingerBend2D, fingerJoint, thumbBend2D, thumbJoint, type HandEdge } from '../fingers/fingerAngle'
import { handEdgeOn, handSquareOn } from '../wrist/wristPlanes'
import type { FingerMovementId, FingerName, MovementSpec, PoseText, PositionRule } from './types'

type Level = 'mp' | 'pip' | 'dip'

/**
 * Which edge of the hand faces the camera for each finger. Fingers bend toward the palm, so the
 * camera must see the finger from the side; then the others hide behind the nearest one. On FreiHAND,
 * little-finger joints read 6–7° off (median) from their own edge, 10–11° from the thumb edge, and ring
 * did better from the little edge too. Index and middle were mixed; from the thumb edge only the index
 * is in front, and it's easy to keep straight (PLAN.md, "Fingers and thumb").
 */
export const FINGER_EDGE: Record<FingerName, HandEdge> = { index: 'thumb', middle: 'thumb', ring: 'little', little: 'little' }

const EDGE_WORDS: Record<HandEdge, string> = { thumb: 'thumb side', little: 'little-finger side' }
/** The finger in front, which must stay straight so the measured one comes out from behind it. */
const IN_FRONT: Partial<Record<FingerName, FingerName>> = { middle: 'index', ring: 'little' }

const hold = (text: string) => `${text} Hold still.`
const rule = (id: string, label: string, fix: string, ok: PositionRule['ok']): PositionRule => ({ id, label, fix, ok })

/**
 * Side-on: the knuckles line up behind each other (spread at most this share of the hand's length).
 * On FreiHAND stills 0.55 passes 97% of hands within 30° of side-on, 19% at 45–60° and 2% past 60°
 * (past 45° the picture alone is 7–14° off the true bend). On shaky clips of side-on hands it fails
 * 4–7% of frames; the wrist's 0.45 failed 14–18%, enough to keep restarting holds.
 */
const SIDE_ON_SPREAD = 0.55
const sideOn = (edge: HandEdge) =>
  rule('side-on', 'Hand side-on to the camera', `Turn your hand so its ${EDGE_WORDS[edge]} faces the camera`, (img, _s, a) =>
    handEdgeOn(img, a, SIDE_ON_SPREAD),
  )
/** Knuckle width for "palm toward the camera" (thumb setups), as a share of the hand's length: the bar they were tested with. */
const PALM_ON_SPREAD = 0.4
const PALM_ON = rule('palm-on', 'Palm toward the camera', 'Turn your palm toward the camera', (img, _s, a) => handSquareOn(img, a, PALM_ON_SPREAD))

const LEVEL_TEXT: Record<Level, { name: string; title: string; how: (finger: string) => string; result: string }> = {
  mp: {
    name: 'MP flexion',
    title: 'Bend at the big knuckle',
    how: (f) => `Bend your ${f} finger at the big knuckle as far as you can, keeping the finger straight.`,
    result: 'Most bent',
  },
  pip: {
    name: 'PIP flexion–extension',
    title: 'Curl your finger',
    how: (f) => `Keep the big knuckle straight and curl your ${f} finger as far as you can, bending the middle joint.`,
    result: 'Most bent',
  },
  dip: {
    name: 'DIP flexion–extension',
    title: 'Curl your fingertip',
    how: (f) => `Keep the big knuckle straight and curl your ${f} finger as far as you can, bending the tip.`,
    result: 'Most bent',
  },
}

// Normal ranges: Pedretti OT recording form (Fig. 7-5), the same as AAOS.
const LEVEL_LIMITS: Record<Level, Pick<MovementSpec, 'minChange' | 'minEndAlone'> & { end: number }> = {
  mp: { minChange: 25, minEndAlone: 30, end: 90 },
  pip: { minChange: 30, minEndAlone: 35, end: 100 },
  dip: { minChange: 20, minEndAlone: 25, end: 90 },
}

const common = { view: 'fingers' as const, headroom: false, usesHand: true, maxStart: 20 }

function fingerStart(finger: FingerName): PoseText {
  const edge = EDGE_WORDS[FINGER_EDGE[finger]]
  return {
    title: 'Straighten your fingers',
    how: hold(`Hand side-on, ${edge} toward the camera. Fingers straight.`),
    spoken: `Turn your hand so its ${edge} faces the camera. Straighten your fingers, and hold still.`,
    result: 'Straightest',
  }
}

function fingerEnd(finger: FingerName, level: Level): PoseText {
  const front = IN_FRONT[finger]
  const keep = front ? `Keep your ${front} finger straight. ` : ''
  const how = keep + LEVEL_TEXT[level].how(finger)
  return { title: LEVEL_TEXT[level].title, how: hold(how), spoken: `${how} Hold.`, result: LEVEL_TEXT[level].result }
}

function fingerSpec(finger: FingerName, level: Level): MovementSpec {
  const points = fingerJoint(finger, level)
  const edge = FINGER_EDGE[finger]
  const limits = LEVEL_LIMITS[level]
  return {
    ...common,
    id: `${finger}-${level}`,
    name: `${finger[0].toUpperCase()}${finger.slice(1)} finger ${LEVEL_TEXT[level].name}`,
    angle: fingerBend2D(points, edge),
    measured: () => points,
    // Only the joint's own points must be seen: the size and side-on checks use where the other
    // points are, whatever their score (in shaky clips the wrist alone dropped under 0.3 in 14–19% of frames).
    required: () => points,
    positions: [sideOn(edge)],
    stance: `Sit with your hand close to the camera (30–60 cm), side-on, ${EDGE_WORDS[edge]} toward it`,
    start: fingerStart(finger),
    end: fingerEnd(finger, level),
    minChange: limits.minChange,
    minEndAlone: limits.minEndAlone,
    normal: { start: 0, end: limits.end, source: 'AAOS' },
    figure: `finger-${level}`,
  }
}

const THUMB_START: PoseText = {
  title: 'Straighten your thumb',
  how: hold('Palm toward the camera, fingers up. Thumb straight, out to the side.'),
  spoken: 'Turn your palm toward the camera, straighten your thumb, and hold still.',
  result: 'Straightest',
}

function thumbSpec(level: 'mp' | 'ip'): MovementSpec {
  const points = thumbJoint(level)
  const mp = level === 'mp'
  const how = mp
    ? 'Bend your thumb across your palm at its big knuckle as far as you can, keeping the tip straight.'
    : 'Bend the tip of your thumb as far as you can.'
  return {
    ...common,
    id: `thumb-${level}`,
    name: mp ? 'Thumb MP flexion–extension' : 'Thumb IP flexion–extension',
    angle: thumbBend2D(points),
    measured: () => points,
    required: () => points,
    positions: [PALM_ON],
    stance: 'Sit with your hand close to the camera (30–60 cm), palm toward it',
    start: THUMB_START,
    end: { title: mp ? 'Bend at the big knuckle' : 'Bend the tip', how: hold(how), spoken: `${how} Hold.`, result: 'Most bent' },
    minChange: mp ? 15 : 20,
    minEndAlone: mp ? 20 : 25,
    normal: { start: 0, end: mp ? 50 : 80, source: 'AAOS' },
    figure: `thumb-${level}`,
  }
}

const FINGERS: FingerName[] = ['index', 'middle', 'ring', 'little']
const LEVELS: Level[] = ['mp', 'pip', 'dip']

/** Thumb first, then each finger's MP, PIP and DIP (the recording form's order). */
export const FINGER_MOVEMENT_ORDER: FingerMovementId[] = [
  'thumb-mp',
  'thumb-ip',
  ...FINGERS.flatMap((f) => LEVELS.map((l) => `${f}-${l}` as const)),
]

export const FINGER_MOVEMENTS = Object.fromEntries(
  FINGER_MOVEMENT_ORDER.map((id) => {
    const [part, level] = id.split('-')
    return [id, part === 'thumb' ? thumbSpec(level as 'mp' | 'ip') : fingerSpec(part as FingerName, level as Level)]
  }),
) as Record<FingerMovementId, MovementSpec>

/** The finger a movement bends (index-pip → index); none for the thumb and other movements. */
export function fingerOf(id: string): FingerName | undefined {
  const finger = id.split('-')[0] as FingerName
  return FINGERS.includes(finger) ? finger : undefined
}
