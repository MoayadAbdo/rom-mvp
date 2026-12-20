import type { Side } from '../body/side'
import { HAND_STEPS, type HandStep, type JointKey } from './handSteps'
import { BEND_MIDDLE_TOO, knuckleOnly } from './knuckleOnly'
import type { StepFrame } from './readStep'
import { StillHold } from './StillHold'
import { medianBones } from './thumbFlat'

export type Readings = Partial<Record<JointKey, number>>

/** What was measured on one hand: how straight each joint got, and how far it bent. */
export interface HandReadings {
  extension: Readings
  flexion: Readings
  skipped: string[]
  /** Readings that only just settled, per kind: shown with "check with a goniometer". */
  unsure?: { extension: JointKey[]; flexion: JointKey[] }
}

export interface HandTestState {
  phase: 'intro' | 'step' | 'done-step' | 'results'
  hands: Side[]
  handIndex: number
  stepIndex: number
  progress: number
  results: Partial<Record<Side, HandReadings>>
  /** What to say while the hold waits longer (a curl bent only at the knuckle). */
  hint: string | null
}

/**
 * A curl only counts once the finger (or thumb) has really bent: its joints together at least this
 * much more than they read straight (the open-hand step), and at least this much in all. With a
 * 30°-in-all bar, a straight finger's jumpy readings finished the index and middle curls on their
 * own right after the open hand, in the same position.
 */
const CURL_MORE = { finger: 40, thumb: 25 }
const CURL_LEAST = { finger: 45, thumb: 30 }
/** When the straight reading is missing, the curl must reach this in all. */
const CURL_ALONE = { finger: 60, thumb: 40 }

/** Does a curl's reading count, against how straight the same joints were? */
export function curled(needs: JointKey[], r: Readings, straight: Readings): boolean {
  const kind = needs[0]?.startsWith('thumb') ? 'thumb' : 'finger'
  const total = needs.reduce((sum, k) => sum + (r[k] ?? 0), 0)
  if (!needs.every((k) => straight[k] !== undefined)) return total >= CURL_ALONE[kind]
  const before = needs.reduce((sum, k) => sum + Math.max(0, straight[k]!), 0)
  return total >= Math.max(CURL_LEAST[kind], before + CURL_MORE[kind])
}
/** "Well done" shows this long between steps. */
const DONE_MS = 900

const empty = (): HandReadings => ({ extension: {}, flexion: {}, skipped: [] })

/** Runs the hand test's steps on each hand in turn and collects the readings. */
export class HandTestSession {
  private state: HandTestState = { phase: 'intro', hands: [], handIndex: 0, stepIndex: 0, progress: 0, results: {}, hint: null }
  private readonly hold = new StillHold()
  private doneAt = 0
  /** The thumb's bone lengths while the open palm step held it straight (this hand). */
  private straightThumb: number[] | null = null
  private thumbFrames: number[][] = []

  constructor(private readonly steps: HandStep[] = HAND_STEPS) {}

  get current(): HandTestState {
    return this.state
  }

  get step(): HandStep | null {
    return this.state.phase === 'step' || this.state.phase === 'done-step' ? this.steps[this.state.stepIndex] : null
  }

  get hand(): Side | null {
    return this.state.hands[this.state.handIndex] ?? null
  }

  /** How long the thumb bones looked straight, once the open palm step is done. */
  get thumbStraight(): number[] | null {
    return this.straightThumb
  }

  begin(hands: Side[]) {
    this.hold.reset()
    this.forgetThumb()
    this.state = { phase: 'step', hands, handIndex: 0, stepIndex: 0, progress: 0, results: Object.fromEntries(hands.map((h) => [h, empty()])), hint: null }
  }

  update(frame: StepFrame, t: number): HandTestState {
    const s = this.state
    if (s.phase === 'done-step') {
      if (t - this.doneAt >= DONE_MS) this.next()
      return this.state
    }
    if (s.phase !== 'step') return s
    const step = this.steps[s.stepIndex]
    const straight = s.results[this.hand!]?.extension ?? {}
    const accept = step.kind === 'flexion' ? (r: Readings) => curled(step.needs, r, straight) : undefined
    // Bent only at the knuckle: wait longer for the middle of the finger, then read it anyway.
    const longHold = step.kind === 'flexion' ? (r: Readings) => knuckleOnly(step.needs, r, straight) : undefined
    const held = this.hold.update(frame, t, { needs: step.needs, alsoReads: step.alsoReads, accept, longHold })
    const keepsThumb = step.view === 'palm' && step.kind === 'extension'
    if (keepsThumb && frame.ok && frame.thumbBones) this.thumbFrames = [...this.thumbFrames.slice(-29), frame.thumbBones]
    if (!held.readings) {
      this.state = { ...s, progress: held.progress, hint: held.long ? BEND_MIDDLE_TOO : null }
      return this.state
    }
    const hand = this.hand!
    const before = s.results[hand] ?? empty()
    const unsure = before.unsure ?? { extension: [], flexion: [] }
    // a joint read again replaces its earlier reading, and its "unsure" mark with it
    const kept = held.readings
    const nowUnsure = { ...unsure, [step.kind]: [...unsure[step.kind].filter((k) => !(k in kept)), ...held.unsure] }
    const merged = { ...before, [step.kind]: { ...before[step.kind], ...kept }, unsure: nowUnsure }
    const results = { ...s.results, [hand]: merged }
    if (keepsThumb) this.straightThumb = medianBones(this.thumbFrames)
    this.doneAt = t
    this.state = { ...s, phase: 'done-step', progress: 1, results, hint: null }
    return this.state
  }

  /** Moves on without this step's readings (a finger that can't do it, or the camera can't see). */
  skip() {
    const s = this.state
    if (s.phase !== 'step') return
    const hand = this.hand!
    const before = s.results[hand] ?? empty()
    this.state = { ...s, results: { ...s.results, [hand]: { ...before, skipped: [...before.skipped, this.steps[s.stepIndex].id] } } }
    this.next()
  }

  restart() {
    this.hold.reset()
    this.state = { phase: 'intro', hands: [], handIndex: 0, stepIndex: 0, progress: 0, results: {}, hint: null }
  }

  private forgetThumb() {
    this.straightThumb = null
    this.thumbFrames = []
  }

  private next() {
    this.hold.reset()
    this.thumbFrames = []
    const s = { ...this.state, hint: null }
    if (s.stepIndex + 1 < this.steps.length) this.state = { ...s, phase: 'step', stepIndex: s.stepIndex + 1, progress: 0 }
    else if (s.handIndex + 1 < s.hands.length) {
      this.forgetThumb()
      this.state = { ...s, phase: 'step', handIndex: s.handIndex + 1, stepIndex: 0, progress: 0 }
    }
    else this.state = { ...s, phase: 'results', progress: 0 }
  }
}
