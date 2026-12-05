import type { Side } from '../body/side'
import { fistTowardCamera, forearmSupination2D } from '../forearm/forearmAngle'
import { HAND } from '../wrist/handIndex'
import type { MovementSpec, PoseText } from './types'

type ForearmId = 'forearm-supination' | 'forearm-pronation'

const SHOULDER = { left: 11, right: 12 } as const
const WRIST = { left: 15, right: 16 } as const

/** The knuckle line is the reading; the box for the hand comes from the shoulder and wrist. */
const measured = () => [HAND.littleKnuckle, HAND.indexKnuckle]
// Not the hand's wrist point: it hides behind the fist seen end-on (scored under 0.3 in 1 in 10).
const required = (side: Side) => [SHOULDER[side], WRIST[side], HAND.indexKnuckle, HAND.middleKnuckle, HAND.littleKnuckle]

const FIST = {
  id: 'fist',
  label: 'Fist pointing at the camera',
  fix: 'Point your forearm and fist straight at the camera',
  ok: (image: Parameters<MovementSpec['angle']>[0], _side: Side, aspect: number) => fistTowardCamera(image, aspect),
}
const hold = (text: string) => `${text} Hold still.`

const START: PoseText = {
  title: 'Thumb up',
  how: hold('Elbow bent and tucked against your side, forearm pointing at the camera. Make a fist with your thumb on top.'),
  spoken: 'Tuck your elbow against your side, point your forearm at the camera, and make a fist with your thumb on top. Hold still.',
  result: 'Thumb up',
}

const end = (way: 'up' | 'down'): PoseText => ({
  title: `Turn your palm ${way}`,
  how: hold(`Keep the fist and turn it so your palm faces ${way}, as far as you can. Keep your elbow against your side.`),
  spoken: `Turn your palm ${way} as far as you can, keep your elbow against your side, and hold.`,
  result: 'Furthest',
})

const common = {
  view: 'end-on' as const,
  headroom: false,
  usesHand: true,
  measured,
  required,
  positions: [FIST],
  stance: 'Sit facing the camera, about 60–90 cm away, with the camera level and at the height of your hand',
  start: START,
  // Wider than the wrist's 15°: the knuckle line's own tilt differs a few degrees from person to person.
  maxStart: 20,
  minChange: 30,
  minEndAlone: 35,
}

// Normal ranges: Pedretti OT recording form (Fig. 7-5), the same as AAOS.
export const FOREARM_MOVEMENTS: Record<ForearmId, MovementSpec> = {
  'forearm-supination': {
    ...common,
    id: 'forearm-supination',
    name: 'Forearm supination',
    angle: forearmSupination2D,
    end: end('up'),
    normal: { start: 0, end: 80, source: 'AAOS' },
    figure: 'forearm-sup',
  },
  'forearm-pronation': {
    ...common,
    id: 'forearm-pronation',
    name: 'Forearm pronation',
    angle: (image, side, aspect) => -forearmSupination2D(image, side, aspect),
    end: end('down'),
    normal: { start: 0, end: 80, source: 'AAOS' },
    figure: 'forearm-pron',
  },
}
