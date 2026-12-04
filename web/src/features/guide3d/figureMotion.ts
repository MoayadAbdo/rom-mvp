import type { Side } from '../body/side'
import type { Pose } from '../movements/types'
import type { Figure3D as Figure } from './setups'
import { type ArmAngles, BACK, FORWARD, HANGING, lateral, medial } from './armPose'
import { normalize, scale, add } from './vec'

/** Which part moves (and turns about the joint at its near end). */
export type MovingPart = 'upperArm' | 'forearm' | 'hand'

export interface FigureMotion {
  /** Arm angles for a reading of the measured movement, in degrees. */
  angles(reading: number, side: Side): ArmAngles
  /** Textbook end of the movement (the spec's normal end, or the 2D demo's when none is listed). */
  end: number
  /** The start demo eases into the start position from here. */
  startFrom: number
  /** Readings the figure can show (the joint's limits). */
  limits: [number, number]
  moving: MovingPart
  /** Highlight the whole arm, or just the hand (wrist movements). */
  highlight: 'arm' | 'hand'
}

const smooth = (x: number) => {
  const t = Math.max(0, Math.min(1, x))
  return t * t * (3 - 2 * t)
}

// Adduction passes in front of the body: the arm goes across at 60° forward of straight sideways
// (less and the upper arm would pass through the chest).
const ACROSS_FORWARD = 60
const acrossDirection = (side: Side) =>
  normalize(add(scale(medial(side), Math.cos((ACROSS_FORWARD * Math.PI) / 180)), scale(FORWARD, Math.sin((ACROSS_FORWARD * Math.PI) / 180))))
/** Raise along that direction whose front-view angle equals the reading (what the camera measures). */
const acrossRaise = (reading: number) => {
  const r = (Math.max(-80, Math.min(80, reading)) * Math.PI) / 180
  return (Math.atan(Math.tan(r) / Math.cos((ACROSS_FORWARD * Math.PI) / 180)) * 180) / Math.PI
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
    // palm forward; the upper arm turns outward on the way up, so the palm faces the head at the top
    angles: (r, side) => ({ ...HANGING, toward: lateral(side), raise: r, forearm: 90, turn: 90 * smooth((r - 60) / 90) }),
    end: 180,
    startFrom: 40,
    limits: [-20, 180],
  }),
  'shoulder-across': shoulder({
    angles: (r, side) => ({ ...HANGING, toward: acrossDirection(side), raise: acrossRaise(r) }),
    end: 40,
    startFrom: 30,
    limits: [-20, 60],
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
export function demoKeyframes(figure: Figure, pose: Pose | 'whole', side: Side): ArmAngles[] {
  const f = FIGURE_MOTION[figure]
  if (pose === 'end' || pose === 'whole') return [f.angles(0, side), f.angles(f.end, side)]
  if (isRotation(figure)) {
    const out = f.angles(0, side)
    return [{ ...out, raise: 0, elbow: 0 }, { ...out, elbow: 0 }, out]
  }
  return [f.angles(f.startFrom, side), f.angles(0, side)]
}
