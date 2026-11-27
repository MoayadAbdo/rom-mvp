import type { Side } from '../elbow/elbowAngle'
import { HoldDetector } from './HoldDetector'

export type Phase = 'intro' | 'setup' | 'step' | 'celebrate' | 'switch' | 'results'
export type Movement = 'straighten' | 'bend'

export interface StepDef {
  arm: Side
  movement: Movement
}

export interface ArmResult {
  extension: number | null
  flexion: number | null
}

export interface SessionState {
  phase: Phase
  steps: StepDef[]
  stepIndex: number
  /** The arm being set up or measured. */
  arm: Side | null
  /** 0–1 progress of the current hold (setup lock-in or a step). */
  holdProgress: number
  /** True right after a step starts: time to get into the pose before holds count. */
  settling: boolean
  results: Record<Side, ArmResult>
  /** Last reading taken, for the "Well done" message. */
  lastReading: number | null
}

export interface SessionOptions {
  setupMs: number
  holdMs: number
  settleMs: number
  celebrateMs: number
  switchMs: number
  tolerance: number
  /** Bend holds only count this far past the straight reading. */
  minBend: number
  /** Bend holds only count above this when the straight step was skipped. */
  minBendAlone: number
}

// Timings follow the hand assessment this is modelled on: 3 s holds, 1.5 s "well done".
export const SESSION_DEFAULTS: SessionOptions = {
  setupMs: 1000,
  holdMs: 3000,
  settleMs: 1500,
  celebrateMs: 1500,
  switchMs: 3000,
  tolerance: 3,
  minBend: 30,
  minBendAlone: 60,
}

const emptyResults = (): Record<Side, ArmResult> => ({
  left: { extension: null, flexion: null },
  right: { extension: null, flexion: null },
})

/**
 * The whole guided assessment: get in position, then for each arm straighten and hold,
 * bend and hold, with a short "well done" between steps and a pause to turn around
 * between arms. Pure logic: fed one frame at a time, so it can be tested without a camera.
 */
export class RomSession {
  private readonly options: SessionOptions
  private readonly hold: HoldDetector
  private readonly setupHold: HoldDetector
  private phase: Phase = 'intro'
  private steps: StepDef[] = []
  private stepIndex = 0
  private phaseStart = 0
  private progress = 0
  private results = emptyResults()
  private lastReading: number | null = null
  private now = 0

  constructor(options: Partial<SessionOptions> = {}) {
    this.options = { ...SESSION_DEFAULTS, ...options }
    this.hold = new HoldDetector(this.options.holdMs, this.options.tolerance)
    this.setupHold = new HoldDetector(this.options.setupMs, Infinity)
  }

  begin(arms: Side[]): void {
    this.steps = arms.flatMap((arm) => [
      { arm, movement: 'straighten' as const },
      { arm, movement: 'bend' as const },
    ])
    this.results = emptyResults()
    this.lastReading = null
    this.stepIndex = 0
    this.enter('setup')
  }

  /** Moves on without a reading for this step. */
  skip(): void {
    if (this.phase !== 'step' && this.phase !== 'setup') return
    this.lastReading = null
    this.advance()
  }

  restart(): void {
    this.phase = 'intro'
    this.steps = []
    this.progress = 0
  }

  update(angle: number | null, positionOk: boolean, timeMs: number): SessionState {
    this.now = timeMs
    const elapsed = timeMs - this.phaseStart
    const o = this.options

    if (this.phase === 'setup') {
      const r = this.setupHold.update(positionOk ? 0 : null, timeMs)
      this.progress = r.progress
      if (r.held !== null) this.enter('step')
    } else if (this.phase === 'step') {
      const counts = elapsed >= o.settleMs && positionOk && angle !== null && this.eligible(angle)
      const r = this.hold.update(counts ? angle : null, timeMs)
      this.progress = r.progress
      if (r.held !== null) this.record(r.held)
    } else if (this.phase === 'celebrate' && elapsed >= o.celebrateMs) {
      this.advance()
    } else if (this.phase === 'switch' && elapsed >= o.switchMs) {
      this.enter('setup')
    }
    return this.state()
  }

  private eligible(angle: number): boolean {
    const step = this.steps[this.stepIndex]
    if (step.movement === 'straighten') return true
    const extension = this.results[step.arm].extension
    return extension === null ? angle >= this.options.minBendAlone : angle >= extension + this.options.minBend
  }

  private record(held: number) {
    const step = this.steps[this.stepIndex]
    const result = this.results[step.arm]
    if (step.movement === 'straighten') result.extension = held
    else result.flexion = held
    this.lastReading = held
    this.enter('celebrate')
  }

  private advance() {
    const current = this.steps[this.stepIndex]
    this.stepIndex += 1
    const next = this.steps[this.stepIndex]
    if (!next) this.enter('results')
    else if (next.arm !== current.arm) this.enter('switch')
    else this.enter('step')
  }

  private enter(phase: Phase) {
    this.phase = phase
    this.phaseStart = this.now
    this.progress = 0
    this.hold.reset()
    this.setupHold.reset()
  }

  state(): SessionState {
    const step = this.steps[this.stepIndex]
    return {
      phase: this.phase,
      steps: this.steps,
      stepIndex: this.stepIndex,
      arm: step?.arm ?? null,
      holdProgress: this.progress,
      settling: this.phase === 'step' && this.now - this.phaseStart < this.options.settleMs,
      results: { left: { ...this.results.left }, right: { ...this.results.right } },
      lastReading: this.lastReading,
    }
  }
}
