import type { Side } from '../elbow/elbowAngle'
import { QualityVote } from './QualityVote'
import { StrictHold } from './StrictHold'
import { ZoneHold } from './ZoneHold'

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
  /** The reading is the best position held at least this long within the hold. */
  sustainMs: number
  /** Straighten holds only count below this, so a bent arm isn't taken as "straightest". */
  maxStraight: number
  /** Bend holds only count this far past the straight reading. */
  minBend: number
  /** Bend holds only count above this when the straight step was skipped. */
  minBendAlone: number
  /** 'new' = DIGITS-style zone hold with a quality vote; 'old' = ±3°, any bad frame restarts. */
  holds: 'new' | 'old'
  /** Frames the arm may go unseen in a row (~0.5 s) before the hold restarts; shorter gaps are skipped. */
  unseenFrames: number
}

// Timings follow DIGITS' hand assessment: 3 s holds after a 1.5 s grace, 1.5 s "well done".
export const SESSION_DEFAULTS: SessionOptions = {
  setupMs: 1000,
  holdMs: 3000,
  settleMs: 1500,
  celebrateMs: 1500,
  switchMs: 3000,
  // Half the hold: long enough to average out sway, short enough to catch a limit reached late
  // (tools/compare_holds.mjs).
  sustainMs: 1500,
  maxStraight: 60,
  minBend: 30,
  minBendAlone: 60,
  holds: 'new',
  unseenFrames: 15,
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
  private readonly hold: ZoneHold
  private readonly setupHold: ZoneHold
  private readonly vote = new QualityVote()
  private readonly zoneVote = new QualityVote()
  private unseen = 0
  private readonly strict: StrictHold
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
    this.hold = new ZoneHold(this.options.holdMs, this.options.sustainMs)
    this.setupHold = new ZoneHold(this.options.setupMs, this.options.sustainMs)
    this.strict = new StrictHold(this.options.holdMs)
  }

  begin(arms: Side[]): void {
    this.steps = arms.flatMap((arm) => [
      { arm, movement: 'straighten' as const },
      { arm, movement: 'bend' as const },
    ])
    this.results = emptyResults()
    this.lastReading = null
    this.stepIndex = 0
    this.vote.reset()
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
    // One jittery frame can't stop a hold: most recent frames must agree the position is bad.
    const voted = this.vote.update(positionOk)
    const ok = o.holds === 'old' ? positionOk : voted

    if (this.phase === 'setup') {
      const r = this.setupHold.update(ok ? 0 : null, timeMs, 'min')
      this.progress = r.progress
      if (r.held !== null) this.enter('step')
    } else if (this.phase === 'step') {
      const settled = elapsed >= o.settleMs
      const inZone = angle !== null && this.eligible(angle)
      const best = this.steps[this.stepIndex].movement === 'straighten' ? 'min' : 'max'
      let r: { progress: number; held: number | null }
      if (o.holds === 'old') {
        r = this.strict.update(settled && positionOk && inZone ? angle : null, timeMs)
      } else {
        // DIGITS-style: the hold runs while the pose is in its zone, and only stops when most
        // recent frames agree it left the zone or the position is wrong. Frames where the arm
        // isn't seen are skipped, unless that lasts more than ~0.5 s.
        this.unseen = angle === null ? this.unseen + 1 : 0
        const zoneOk = angle === null ? true : this.zoneVote.update(inZone)
        const lost = this.unseen > o.unseenFrames
        if (!settled || !ok || !zoneOk || lost) r = this.hold.update(null, timeMs, best)
        else if (inZone) r = this.hold.update(angle, timeMs, best)
        else r = { progress: this.progress, held: null }
      }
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
    if (step.movement === 'straighten') return angle <= this.options.maxStraight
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
    this.strict.reset()
    this.zoneVote.reset()
    this.unseen = 0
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
