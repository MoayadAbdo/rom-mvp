import type { Side } from '../body/side'
import type { Figure } from '../movements/types'
import { FORWARD, UP, lateral } from './armPose'
import { type Vec3, add, normalize, scale } from './vec'

/** Standing; seated at a table in front (elbows on it); at a table beside the chair; or just seated. */
export type Posture = 'stand' | 'sit-upright' | 'sit-table' | 'sit'
/** Where the phone stands, seen from the person: beside the measured arm, in front, or above the hand. */
export type CameraPlace = 'side' | 'front' | 'above'
/** 'setup' shows the person and the phone; 'move' looks closely at the movement. */
export type Framing = 'setup' | 'move'

export interface GuideSetup {
  posture: Posture
  camera: CameraPlace
  /** Phone to the part it films, in metres, and how the guide says it. */
  distance: number
  distanceLabel: string
  /** What the phone points at. */
  aim: 'chest' | 'hand'
  /** Movement view: degrees turned from the phone's view toward the person's front, and looking down. */
  moveView: { turn: number; lift: number }
}

const STANDING_SIDE: GuideSetup = {
  posture: 'stand',
  camera: 'side',
  distance: 2,
  distanceLabel: 'about 2 m, chest height',
  aim: 'chest',
  moveView: { turn: 26, lift: 8 },
}
// the 90/90 position reads better from higher and further round: upper arm out, forearm forward
const ROTATION: GuideSetup = { ...STANDING_SIDE, moveView: { turn: 42, lift: 20 } }
const STANDING_FRONT: GuideSetup = { ...STANDING_SIDE, camera: 'front' }
const NEAR = { distance: 0.75, distanceLabel: '60–90 cm', aim: 'hand', moveView: { turn: 26, lift: 16 } } as const
const UPRIGHT: GuideSetup = { posture: 'sit-upright', camera: 'front', ...NEAR }
const TABLE_SIDE: GuideSetup = { posture: 'sit-table', camera: 'side', ...NEAR }
const TABLE_ABOVE: GuideSetup = { posture: 'sit-table', camera: 'above', ...NEAR, moveView: { turn: 0, lift: 72 } }
/** Forearm turning: seated, no table, phone level with the fist in front. */
const FIST_TO_PHONE: GuideSetup = { posture: 'sit', camera: 'front', ...NEAR, moveView: { turn: 34, lift: 14 } }
/** Fingers and thumb: hand close to the phone, which stands on the table in front. */
const CLOSE: GuideSetup = { posture: 'sit-upright', camera: 'front', distance: 0.45, distanceLabel: '30–60 cm', aim: 'hand', moveView: { turn: 12, lift: 6 } }

export const SETUPS: Record<Figure, GuideSetup> = {
  elbow: STANDING_SIDE,
  'shoulder-side': STANDING_SIDE,
  'shoulder-back': STANDING_SIDE,
  'shoulder-turn-up': ROTATION,
  'shoulder-turn-down': ROTATION,
  'shoulder-front': STANDING_FRONT,
  'wrist-up-flex': UPRIGHT,
  'wrist-up-ext': UPRIGHT,
  'wrist-up-ulnar': UPRIGHT,
  'wrist-up-radial': UPRIGHT,
  'wrist-table-flex': TABLE_SIDE,
  'wrist-table-ext': TABLE_SIDE,
  'wrist-table-ulnar': TABLE_ABOVE,
  'wrist-table-radial': TABLE_ABOVE,
  'forearm-sup': FIST_TO_PHONE,
  'forearm-pron': FIST_TO_PHONE,
  'finger-mp': CLOSE,
  'finger-pip': CLOSE,
  'finger-dip': CLOSE,
  'finger-point': CLOSE,
  'finger-open': CLOSE,
  'finger-curl': CLOSE,
  'finger-fist': CLOSE,
  'thumb-mp': CLOSE,
  'thumb-ip': CLOSE,
  'thumb-bend': CLOSE,
}

/** From the filmed part toward the phone. Side views film the measured arm, so the phone is on its side. */
export function cameraDirection(setup: GuideSetup, side: Side): Vec3 {
  if (setup.camera === 'side') return lateral(side)
  return setup.camera === 'front' ? FORWARD : UP
}

const deg = (d: number) => (d * Math.PI) / 180
const lift = (flat: Vec3, elevation: number): Vec3 => normalize(add(scale(normalize(flat), Math.cos(deg(elevation))), scale(UP, Math.sin(deg(elevation)))))

/**
 * Default viewing direction (from the person toward the viewer). Close to the phone's own view, so the
 * movement looks the way the camera sees it, turned toward the person's front for depth. The setup view
 * turns further and looks down a little, so the phone and the gap to it show too.
 */
export function viewDirection(setup: GuideSetup, side: Side, framing: Framing): Vec3 {
  const out = lateral(side)
  // setup view: further round for the near (seated) setups, so the phone in front doesn't hide the arm
  const { turn, lift: down } = framing === 'setup' ? { turn: setup.posture === 'stand' ? 40 : 58, lift: 22 } : setup.moveView
  if (setup.camera === 'side') return lift(add(scale(out, Math.cos(deg(turn))), scale(FORWARD, Math.sin(deg(turn)))), down)
  if (setup.camera === 'front') return lift(add(scale(FORWARD, Math.cos(deg(turn))), scale(out, Math.sin(deg(turn)))), down)
  // phone above the hand: the setup view looks from outside and a little in front, so the phone
  // above the hand doesn't line up with the head; the movement view looks down nearly as the phone does
  if (framing === 'setup') return lift(add(scale(FORWARD, 0.15), out), 30)
  return lift(add(scale(FORWARD, 0.5), scale(out, 0.5)), down)
}
