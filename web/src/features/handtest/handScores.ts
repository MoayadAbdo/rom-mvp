import type { FingerName } from '../movements/types'
import { FINGERS, type JointKey } from './handSteps'
import type { HandReadings } from './HandTestSession'

export type Digit = FingerName | 'thumb'
export type Grade = 'Excellent' | 'Good' | 'Fair' | 'Poor'

/** Normal flexion per joint: Pedretti's recording form (the same as AAOS). */
const NORMAL: Record<string, number> = { mp: 90, pip: 100, dip: 90, 'thumb-mp': 50, 'thumb-ip': 80 }
const normalOf = (key: JointKey) => NORMAL[key.startsWith('thumb') ? key : key.split('-')[1]]

export interface JointScore {
  key: JointKey
  /** e.g. MCP, PIP, DIP; thumb MP, IP. */
  label: string
  flexion: number | null
  /** How far short of straight it stayed (+), or past straight (−). */
  extension: number | null
  /** The readings only just settled: confirm with a goniometer. */
  unsureFlexion: boolean
  unsureExtension: boolean
}

export interface DigitScore {
  digit: Digit
  joints: JointScore[]
  /** Total bending against normal, 0–1. */
  flexionShare: number | null
  /** How fully it straightened, 0–1 (1 = no joint short of straight). */
  extensionShare: number | null
  /** Total active motion: all bending minus what's short of straight (degrees). */
  tam: number | null
  grade: Grade | null
  /** Joints not measured (TAM needs them all). */
  missing: string[]
}

/** TAM grades by share of normal (Strickland & Glogovac): 85% excellent, 70% good, 50% fair. */
export function grade(share: number): Grade {
  return share >= 0.85 ? 'Excellent' : share >= 0.7 ? 'Good' : share >= 0.5 ? 'Fair' : 'Poor'
}

const LABELS: Record<string, string> = { mp: 'MCP', pip: 'PIP', dip: 'DIP', 'thumb-mp': 'MP', 'thumb-ip': 'IP' }
const keysOf = (digit: Digit): JointKey[] =>
  digit === 'thumb' ? ['thumb-mp', 'thumb-ip'] : (['mp', 'pip', 'dip'] as const).map((l) => `${digit}-${l}` as JointKey)

function score(digit: Digit, r: HandReadings): DigitScore {
  const joints = keysOf(digit).map((key) => ({
    key,
    label: LABELS[key.startsWith('thumb') ? key : key.split('-')[1]],
    flexion: r.flexion[key] ?? null,
    extension: r.extension[key] ?? null,
    unsureFlexion: r.unsure?.flexion.includes(key) ?? false,
    unsureExtension: r.unsure?.extension.includes(key) ?? false,
  }))
  const normal = keysOf(digit).reduce((sum, k) => sum + normalOf(k), 0)
  const all = (f: (j: JointScore) => number | null) => (joints.every((j) => f(j) !== null) ? joints.map((j) => f(j)!) : null)
  const flex = all((j) => j.flexion)
  // Hyperextension isn't counted as extra: only what's short of straight is taken off.
  const short = all((j) => (j.extension === null ? null : Math.max(0, j.extension)))
  const flexTotal = flex ? flex.reduce((a, b) => a + b, 0) : null
  const shortTotal = short ? short.reduce((a, b) => a + b, 0) : null
  const tam = flexTotal !== null && shortTotal !== null ? flexTotal - shortTotal : null
  return {
    digit,
    joints,
    flexionShare: flexTotal === null ? null : Math.min(1, Math.max(0, flexTotal / normal)),
    extensionShare: shortTotal === null ? null : Math.max(0, 1 - shortTotal / normal),
    tam,
    grade: tam === null ? null : grade(tam / normal),
    missing: joints.filter((j) => j.flexion === null || j.extension === null).map((j) => j.label),
  }
}

/** Every finger and the thumb, from one hand's readings. */
export const handScores = (r: HandReadings): DigitScore[] => [...FINGERS, 'thumb' as const].map((d) => score(d, r))
