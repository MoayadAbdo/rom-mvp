import type { Side } from '../body/side'
import { HAND } from '../wrist/handIndex'
import {
  PALM_WAY,
  forearmAcross,
  forearmLevel,
  forearmUpright,
  handEdgeOn,
  handSquareOn,
  wristDeviation2D,
  wristFlexion2D,
} from '../wrist/wristPlanes'
import type { MovementSpec, PoseText, PositionRule, WristSetup } from './types'

type WristId = 'wrist-flexion' | 'wrist-extension' | 'wrist-ulnar-deviation' | 'wrist-radial-deviation'

const ELBOW = { left: 13, right: 14 } as const
const WRIST = { left: 15, right: 16 } as const

/** Forearm line (body) and the middle-finger bone (hand); deviation also needs the knuckles' spread. */
const flexionPoints = (side: Side) => [ELBOW[side], WRIST[side], HAND.wrist, HAND.middleKnuckle]
const deviationPoints = (side: Side) => [...flexionPoints(side), HAND.indexKnuckle, HAND.littleKnuckle]

const negate = (angle: (...a: Parameters<MovementSpec['angle']>) => number): MovementSpec['angle'] => (...a) => -angle(...a)

const rule = (id: string, label: string, fix: string, ok: PositionRule['ok']): PositionRule => ({ id, label, fix, ok })

const UPRIGHT = rule('upright', 'Forearm upright', 'Rest your elbow on the table with your forearm straight up', forearmUpright)
const LEVEL = rule('level', 'Forearm flat on the table', 'Rest your forearm flat on the table', forearmLevel)
const EDGE_ON = rule('edge-on', 'Hand edge-on to the camera', 'Turn your hand so its edge faces the camera', (img, _s, a) => handEdgeOn(img, a))
/** Deviation is read across the palm, so a slanted view would read low: the palm must face the camera squarely. */
const ACROSS_UPRIGHT = rule('across', 'Forearm upright in the picture', 'Keep your forearm upright, not leaning toward the camera', forearmAcross)
const ACROSS_TABLE = rule('across', 'Forearm across the picture', 'Lay your forearm across the picture, not toward the camera', forearmAcross)
const SQUARE_UPRIGHT = rule('square', 'Palm square to the camera', 'Turn your palm straight toward the camera', (img, _s, a) => handSquareOn(img, a))
const SQUARE_TABLE = rule('square', 'Camera straight above the hand', 'Put the camera above your hand, looking straight down', (img, _s, a) => handSquareOn(img, a))
const hold = (text: string) => `${text} Hold still.`

const START: Record<WristSetup, { flex: PoseText; deviation: PoseText }> = {
  upright: {
    flex: {
      title: 'Forearm up, wrist straight',
      how: hold('Elbow on the table, forearm straight up, little finger toward the camera. Relax your fingers and keep your wrist straight.'),
      spoken: 'Rest your elbow on the table with your forearm straight up and your little finger toward the camera. Keep your wrist straight, and hold still.',
      result: 'Wrist straight',
    },
    deviation: {
      title: 'Palm to the camera, wrist straight',
      how: hold('Elbow on the table, forearm straight up, palm toward the camera. Fingers together, wrist straight.'),
      spoken: 'Rest your elbow on the table with your forearm straight up and your palm toward the camera. Keep your wrist straight, and hold still.',
      result: 'Wrist straight',
    },
  },
  table: {
    flex: {
      title: 'Forearm on the table, palm down',
      how: hold('Forearm flat on the table, palm down, hand over the edge. Relax your fingers and keep your wrist straight.'),
      spoken: 'Rest your forearm on the table, palm down, with your hand over the edge. Keep your wrist straight, and hold still.',
      result: 'Wrist straight',
    },
    deviation: {
      title: 'Forearm on the table, palm down',
      how: hold('Forearm flat on the table, palm down. Fingers together, wrist straight.'),
      spoken: 'Rest your forearm flat on the table, palm down. Keep your wrist straight, and hold still.',
      result: 'Wrist straight',
    },
  },
}

const END = {
  flex: (setup: WristSetup): PoseText => ({
    title: setup === 'table' ? 'Bend your wrist down' : 'Bend your wrist forward',
    how: hold('Bend your hand toward your palm as far as you can. Keep your forearm still.'),
    spoken: 'Bend your hand toward your palm as far as you can, keep your forearm still, and hold.',
    result: 'Most bent',
  }),
  ext: (setup: WristSetup): PoseText => ({
    title: setup === 'table' ? 'Bend your wrist up' : 'Bend your wrist back',
    how: hold('Bend your hand back, away from your palm, as far as you can. Keep your forearm still.'),
    spoken: 'Bend your hand back, away from your palm, as far as you can, keep your forearm still, and hold.',
    result: 'Most bent back',
  }),
  ulnar: {
    title: 'Tilt toward your little finger',
    how: hold('Tilt your hand toward your little finger as far as you can. Keep your forearm still.'),
    spoken: 'Tilt your hand toward your little finger as far as you can, keep your forearm still, and hold.',
    result: 'Furthest',
  },
  radial: {
    title: 'Tilt toward your thumb',
    how: hold('Tilt your hand toward your thumb as far as you can. Keep your forearm still.'),
    spoken: 'Tilt your hand toward your thumb as far as you can, keep your forearm still, and hold.',
    result: 'Furthest',
  },
}

const STANCE: Record<WristSetup, { flex: string; deviation: string }> = {
  upright: {
    flex: 'Sit facing the camera, about an arm\'s length away (60–90 cm), elbow on the table',
    deviation: 'Sit facing the camera, about an arm\'s length away (60–90 cm), elbow on the table',
  },
  table: {
    flex: 'Sit at a table with the camera beside it at table height, 60–90 cm from your forearm, looking at it from the side (prop up a phone; a laptop camera sits too high to see the hand over the edge)',
    deviation: 'Sit at a table with the camera 60–90 cm above your hand, looking down',
  },
}

// Normal ranges: Pedretti OT recording form (Fig. 7-5), the same as AAOS.
function wristSpecs(setup: WristSetup): Record<WristId, MovementSpec> {
  const palmWay = setup === 'table' ? PALM_WAY.table : PALM_WAY.upright
  const flexion = wristFlexion2D(palmWay)
  // No thumb checks: the thumb is often hidden behind the hand, the model guesses it, and the check
  // flipped and blocked starting (live tests, both setups). The palm side comes from the setup instead;
  // a hand the wrong way round reads negative, so the bend just never counts.
  const flexRules = setup === 'table' ? [LEVEL, ACROSS_TABLE, EDGE_ON] : [UPRIGHT, ACROSS_UPRIGHT, EDGE_ON]
  const deviationRules = setup === 'table' ? [ACROSS_TABLE, SQUARE_TABLE] : [UPRIGHT, ACROSS_UPRIGHT, SQUARE_UPRIGHT]
  const figure = (kind: 'flex' | 'ext' | 'ulnar' | 'radial') => `wrist-${setup === 'table' ? 'table' : 'up'}-${kind}` as const
  const common = { view: 'hand' as const, headroom: false, usesHand: true, maxStart: 15 }
  return {
    'wrist-flexion': {
      ...common,
      id: 'wrist-flexion',
      name: 'Wrist flexion',
      angle: flexion,
      measured: flexionPoints,
      required: flexionPoints,
      positions: flexRules,
      stance: STANCE[setup].flex,
      start: START[setup].flex,
      end: END.flex(setup),
      minChange: 20,
      minEndAlone: 25,
      normal: { start: 0, end: 80, source: 'AAOS' },
      figure: figure('flex'),
    },
    'wrist-extension': {
      ...common,
      id: 'wrist-extension',
      name: 'Wrist extension',
      angle: negate(flexion),
      measured: flexionPoints,
      required: flexionPoints,
      positions: flexRules,
      stance: STANCE[setup].flex,
      start: START[setup].flex,
      end: END.ext(setup),
      minChange: 20,
      minEndAlone: 25,
      normal: { start: 0, end: 70, source: 'AAOS' },
      figure: figure('ext'),
    },
    'wrist-ulnar-deviation': {
      ...common,
      id: 'wrist-ulnar-deviation',
      name: 'Wrist ulnar deviation',
      angle: wristDeviation2D,
      measured: deviationPoints,
      required: deviationPoints,
      positions: deviationRules,
      stance: STANCE[setup].deviation,
      start: START[setup].deviation,
      end: END.ulnar,
      minChange: 10,
      minEndAlone: 12,
      normal: { start: 0, end: 30, source: 'AAOS' },
      figure: figure('ulnar'),
    },
    'wrist-radial-deviation': {
      ...common,
      id: 'wrist-radial-deviation',
      name: 'Wrist radial deviation',
      angle: negate(wristDeviation2D),
      measured: deviationPoints,
      required: deviationPoints,
      positions: deviationRules,
      stance: STANCE[setup].deviation,
      start: START[setup].deviation,
      end: END.radial,
      minChange: 8,
      minEndAlone: 10,
      normal: { start: 0, end: 20, source: 'AAOS' },
      figure: figure('radial'),
    },
  }
}

export const WRIST_MOVEMENTS: Record<WristSetup, Record<WristId, MovementSpec>> = {
  upright: wristSpecs('upright'),
  table: wristSpecs('table'),
}

export const isWrist = (id: string): id is WristId => id.startsWith('wrist-')
