import type { Side } from '../body/side'
import type { HandEdge } from '../fingers/fingerAngle'
import type { FingerName, Figure, Pose } from '../movements/types'
import { type ArmAngles, type ArmPose, BACK, FORWARD, HANGING, lateral } from './armPose'
import { restingArm } from './posture'
import { FINGER_NAMES, FIST, FLAT_HAND, type FingerBends, type HandJoints } from './handPose'
import type { Vec3 } from './vec'

/** Which part moves (and turns about the joint at its near end). */
export type MovingPart = 'upperArm' | 'forearm' | 'hand'

/** Range arc: around which joint (bone name part), traced by which direction, how big. */
export interface MotionArc {
  pivot: string
  along: (pose: ArmPose) => Vec3
  radius: number
  thin: number
  /** How far the arc sits toward the phone, so the limb doesn't hide it. */
  toward: number
}

export interface FigureMotion {
  /**
   * Arm angles for a reading of the measured movement, in degrees. For finger joints: which finger,
   * and which edge of the hand faces the phone (by default the one the single-joint test uses).
   */
  angles(reading: number, side: Side, finger?: FingerName, edge?: HandEdge): ArmAngles
  /** Textbook end of the movement (the spec's normal end, or the 2D demo's when none is listed). */
  end: number
  /** The start demo eases into the start position from here. */
  startFrom: number
  /** Readings the figure can show (the joint's limits). */
  limits: [number, number]
  moving: MovingPart
  /** Highlight the whole arm, the hand (wrist), forearm and hand (forearm turning), or one finger or the thumb. */
  highlight: 'arm' | 'hand' | 'forearm' | 'finger' | 'thumb'
  /** Arc of a joint other than the moving part's near end (forearm turning, finger joints). */
  arc?: (finger: FingerName) => MotionArc
  /** The movement view looks closely at the hand. */
  closeUp?: boolean
  /** Where the arm that isn't measured goes, when the setup's usual place is in the way. */
  otherArm?: (side: Side, finger: FingerName, edge?: HandEdge) => ArmAngles | undefined
}

/** Elbow on the table, forearm up and leaning 12° toward the camera; the upper arm 30° forward. */
const UPRIGHT = { raise: 30, elbow: 138 }
/** Forearm flat on a table beside the chair: upper arm 15° out, elbow at 90°, palm down. */
const ON_TABLE = { raise: 15, elbow: 90, forearm: -75 }

function shoulder(motion: Omit<FigureMotion, 'moving' | 'highlight'>): FigureMotion {
  return { ...motion, moving: 'upperArm', highlight: 'arm' }
}

function wrist(setup: 'up' | 'table', kind: 'flex' | 'ext' | 'ulnar' | 'radial', end: number): FigureMotion {
  const sign = kind === 'flex' || kind === 'ulnar' ? 1 : -1
  const bend = kind === 'flex' || kind === 'ext'
  const limits: Record<typeof kind, [number, number]> = { flex: [-10, 90], ext: [-10, 80], ulnar: [-10, 40], radial: [-10, 30] }
  return {
    angles: (reading, side) => {
      const arm =
        setup === 'up'
          ? { ...HANGING, toward: FORWARD, ...UPRIGHT, forearm: bend ? 0 : -90 }
          : { ...HANGING, toward: lateral(side), ...ON_TABLE }
      // bending: fingers relaxed; tilting: fingers together and straight (as the instructions say)
      return bend ? { ...arm, wristBend: sign * reading, fingerCurl: 22 } : { ...arm, wristTilt: sign * reading, fingerCurl: 4 }
    },
    end,
    startFrom: 20,
    limits: limits[kind],
    moving: 'hand',
    highlight: 'hand',
  }
}

/** Seated, elbow tucked at the side, forearm level and pointing at the phone, fist closed: thumb up at 0. */
const forearmTurn = (way: 1 | -1): FigureMotion => ({
  angles: (reading) => ({ ...HANGING, toward: FORWARD, raise: 6, elbow: 84, forearm: way * reading, hand: FIST }),
  end: 80,
  startFrom: 30,
  limits: [-10, 90],
  moving: 'hand',
  highlight: 'forearm',
  // the thumb's direction turns about the forearm, like the pencil in the textbook method
  arc: () => ({ pivot: 'Hand', along: (p) => p.thumb, radius: 0.075, thin: 0.004, toward: 0.11 }),
})

/**
 * Hand side-on to the phone in front. Thumb edge toward it (index, middle): forearm across the table,
 * palm up, fingers pointing to the other side. Little-finger edge (ring, little): elbow on the table,
 * forearm up, palm facing in. Thumb: forearm up, palm toward the phone.
 */
const THUMB_EDGE = { toward: FORWARD, raise: 25, elbow: 90, turn: -90, forearm: 100 }
/** Forearm up as for the wrist, the upper arm further forward so the hand is clear of the face. */
const HAND_UP = { raise: 42, elbow: 123 }
const LITTLE_EDGE = { toward: FORWARD, ...HAND_UP, forearm: 0 }
const PALM_TO_PHONE = { toward: FORWARD, ...HAND_UP, forearm: -90 }
/** The edge of the hand toward the phone: given, or the single-joint test's (thumb side for index and middle). */
const edgeOf = (finger: FingerName, edge?: HandEdge): HandEdge => edge ?? (finger === 'index' || finger === 'middle' ? 'thumb' : 'little')
const edgeArm = (finger: FingerName, edge?: HandEdge) => (edgeOf(finger, edge) === 'thumb' ? THUMB_EDGE : LITTLE_EDGE)

const LEVEL_INDEX = { mp: 0, pip: 1, dip: 2 } as const
const BONE_NUMBER: Record<FingerName, number> = { index: 1, middle: 2, ring: 3, little: 4 }

function fingerJoint(level: 'mp' | 'pip' | 'dip', end: number): FigureMotion {
  const k = LEVEL_INDEX[level]
  // the bent joint alone, as the instructions ask (PIP: the fingertip follows a little)
  const bends = (r: number): FingerBends => (level === 'mp' ? [r, 0, 0] : level === 'pip' ? [0, r, 0.35 * r] : [0, 0, r])
  return {
    angles: (reading, _side, finger = 'index', edge) => {
      const hand: HandJoints = { ...FLAT_HAND, fingers: { ...FLAT_HAND.fingers, [finger]: bends(reading) } }
      return { ...HANGING, ...edgeArm(finger, edge), hand }
    },
    end,
    startFrom: 25,
    limits: [-10, end + 10],
    moving: 'hand',
    highlight: 'finger',
    closeUp: true,
    // the other forearm on the lap, out of the way of a hand lying across the table
    otherArm: (side, finger, edge) => (edgeOf(finger, edge) === 'thumb' ? restingArm('sit', side) : undefined),
    arc: (finger) => ({
      pivot: `Finger${BONE_NUMBER[finger]}${k === 0 ? '' : k}`,
      along: (p) => p.fingers![finger][k].dir,
      radius: 0.028,
      thin: 0.0016,
      toward: 0.018,
    }),
  }
}

/**
 * Fingers curling all the way into the palm, as into a fist: knuckle and both joints together.
 * `curling` picks which fingers curl; the rest stay straight. (Shown bending at the middle joint
 * alone, he copied it live: knuckles read −9° to 25° on a healthy hand.)
 */
function fullCurl(end: number, curling: (finger: FingerName, edge?: HandEdge) => FingerName[]): FigureMotion {
  const pip = fingerJoint('pip', end)
  return {
    ...pip,
    angles: (reading, _side, finger = 'middle', edge) => {
      const t = Math.max(0, reading) / end
      const curled = curling(finger, edge)
      const bends = (f: FingerName): FingerBends => (curled.includes(f) ? (FIST.fingers[f].map((b) => b * t) as FingerBends) : FLAT_HAND.fingers[f])
      const hand: HandJoints = { ...FLAT_HAND, fingers: { index: bends('index'), middle: bends('middle'), ring: bends('ring'), little: bends('little') } }
      return { ...HANGING, ...edgeArm(finger, edge), hand }
    },
  }
}

/**
 * The finger nearest the camera stays straight and the other three curl together: pointing with the
 * index from the thumb side, the little finger out from the other side. The measured finger is then
 * the nearest curled one, so its whole outline shows.
 */
const pointingHand = (end: number) =>
  fullCurl(end, (finger, edge) => {
    const straight = edgeOf(finger, edge) === 'thumb' ? 'index' : 'little'
    return FINGER_NAMES.filter((f) => f !== straight)
  })

/** How far the open hand's palm turns toward the phone from the edge, so all four fingers show. */
const OPEN_TURN = 25

/** The open hand: every finger straightening, the palm turned a little toward the phone. */
function openHand(): FigureMotion {
  const mp = fingerJoint('mp', 90)
  return {
    ...mp,
    angles: (reading, _side, finger = 'index', edge) => {
      const arm = edgeArm(finger, edge)
      const toPhone = edgeOf(finger, edge) === 'thumb' ? OPEN_TURN : -OPEN_TURN
      const bends = (f: FingerName): FingerBends => FLAT_HAND.fingers[f].map((b, k) => b + reading * [0.5, 0.8, 0.4][k]) as FingerBends
      const hand: HandJoints = { ...FLAT_HAND, fingers: { index: bends('index'), middle: bends('middle'), ring: bends('ring'), little: bends('little') } }
      return { ...HANGING, ...arm, forearm: arm.forearm + toPhone, hand }
    },
  }
}

function thumbJoint(level: 'mp' | 'ip', end: number): FigureMotion {
  const k = level === 'mp' ? 1 : 2
  return {
    angles: (reading) => {
      // straight and out to the side, then bent across the palm
      const out = { ...FLAT_HAND, thumbOut: 55, thumbForward: 10, thumbMp: 0, thumbIp: 0 }
      const hand: HandJoints = level === 'mp' ? { ...out, thumbMp: reading } : { ...out, thumbIp: reading }
      return { ...HANGING, ...PALM_TO_PHONE, hand }
    },
    end,
    startFrom: 20,
    limits: [-10, end + 10],
    moving: 'hand',
    highlight: 'thumb',
    closeUp: true,
    arc: () => ({ pivot: `Finger0${k}`, along: (p) => p.thumbBones![k].dir, radius: 0.028, thin: 0.0016, toward: 0.018 }),
  }
}

/** Share of the thumb's bend at the MP (the rest at the IP): normal 50° and 80° of 130°. */
const THUMB_MP_SHARE = 50 / 130

/**
 * The hand test's thumb: straight and resting beside the index, then sliding across the palm, flat,
 * bending at the knuckle and the tip together (the reading is MP + IP).
 */
function thumbAcross(end: number): FigureMotion {
  const mp = thumbJoint('mp', end)
  return {
    ...mp,
    angles: (reading) => {
      const beside = { ...FLAT_HAND, thumbOut: 16, thumbForward: 8 }
      const hand: HandJoints = { ...beside, thumbMp: reading * THUMB_MP_SHARE, thumbIp: reading * (1 - THUMB_MP_SHARE) }
      return { ...HANGING, ...PALM_TO_PHONE, hand }
    },
  }
}

const rotation = (way: 1 | -1, end: number): FigureMotion => ({
  angles: (reading, side) => ({ ...HANGING, toward: lateral(side), raise: 90, elbow: 90, turn: way * reading }),
  end,
  startFrom: 40,
  limits: [-30, way === 1 ? 100 : 90],
  moving: 'forearm',
  highlight: 'arm',
})

export const FIGURE_MOTION: Record<Figure, FigureMotion> = {
  'shoulder-side': shoulder({
    angles: (r) => ({ ...HANGING, toward: FORWARD, raise: r }),
    end: 180,
    startFrom: 40,
    limits: [-30, 180],
  }),
  'shoulder-back': shoulder({
    angles: (r) => ({ ...HANGING, toward: BACK, raise: r }),
    end: 60,
    startFrom: 30,
    limits: [-30, 70],
  }),
  'shoulder-front': shoulder({
    // the upper arm turned outward so the palm faces forward (the textbook start), kept all the way up
    // in the frontal plane: palm forward at the top too, thumb toward the head
    angles: (r, side) => ({ ...HANGING, toward: lateral(side), raise: r, turn: 90 }),
    end: 180,
    startFrom: 40,
    limits: [-20, 180],
    // anatomical position: the other palm faces forward too
    otherArm: (side) => ({ ...restingArm('stand', side), forearm: 90 }),
  }),
  'shoulder-turn-up': rotation(1, 90),
  'shoulder-turn-down': rotation(-1, 70),
  elbow: {
    // forearm turned palm up (supinated), as the goniometry texts place it
    angles: (r) => ({ ...HANGING, elbow: r, forearm: 90 }),
    end: 150,
    startFrom: 75,
    limits: [-10, 155],
    moving: 'forearm',
    highlight: 'arm',
  },
  'wrist-up-flex': wrist('up', 'flex', 80),
  'wrist-up-ext': wrist('up', 'ext', 70),
  'wrist-up-ulnar': wrist('up', 'ulnar', 30),
  'wrist-up-radial': wrist('up', 'radial', 20),
  'wrist-table-flex': wrist('table', 'flex', 80),
  'wrist-table-ext': wrist('table', 'ext', 70),
  'wrist-table-ulnar': wrist('table', 'ulnar', 30),
  'wrist-table-radial': wrist('table', 'radial', 20),
  'forearm-sup': forearmTurn(1),
  'forearm-pron': forearmTurn(-1),
  'finger-mp': fingerJoint('mp', 90),
  'finger-pip': fingerJoint('pip', 100),
  'finger-dip': fingerJoint('dip', 90),
  'finger-point': pointingHand(100),
  'finger-curl': fullCurl(100, (finger) => [finger]),
  'finger-fist': fullCurl(100, () => FINGER_NAMES),
  'finger-open': openHand(),
  'thumb-mp': thumbJoint('mp', 50),
  'thumb-ip': thumbJoint('ip', 80),
  'thumb-bend': thumbAcross(130),
}

/** A reading kept inside what the joint can do. */
export function clampReading(figure: Figure, reading: number): number {
  const [lo, hi] = FIGURE_MOTION[figure].limits
  return Math.max(lo, Math.min(hi, reading))
}

const isRotation = (figure: Figure) => figure === 'shoulder-turn-up' || figure === 'shoulder-turn-down'

/**
 * Key poses a demo plays through, in order. 'end' moves from the start position to the textbook end.
 * 'start' eases into the start position; for the rotations it shows getting there: arm out, then elbow bent.
 */
export function demoKeyframes(figure: Figure, pose: Pose | 'whole', side: Side, finger?: FingerName, edge?: HandEdge): ArmAngles[] {
  const f = FIGURE_MOTION[figure]
  const at = (r: number) => f.angles(r, side, finger, edge)
  if (pose === 'end' || pose === 'whole') return [at(0), at(f.end)]
  if (isRotation(figure)) {
    const out = at(0)
    return [{ ...out, raise: 0, elbow: 0 }, { ...out, elbow: 0 }, out]
  }
  return [at(f.startFrom), at(0)]
}
