import type { Side } from '../body/side'
import type { Pose } from '../movements/types'
import { QualityVote } from './QualityVote'
import { fromRest, isRestLean } from './restZero'
import { StrictHold } from './StrictHold'
import { ZoneHold } from './ZoneHold'

export type Phase = 'intro' | 'setup' | 'step' | 'celebrate' | 'switch' | 'results'

/** Skip works while getting into position or holding a step; during "Well done" or the arm switch it would do nothing. */
export const canSkip = (phase: Phase) => phase === 'setup' || phase === 'step'

export interface StepDef {
  arm: Side
  pose: Pose
}

/** Held readings for one arm: where the movement starts, and as far as it goes. */
export interface ArmResult {
  start: number | null
  end: number | null
}

/** Which held angles count for each pose (from the movement). */
export interface EndLimits {
  /** The start pose only counts below this, so a half-raised arm isn't taken as the start. */
  maxStart: number
  /** The end pose only counts this far past the start reading... */
  minChange: number
  /** ...or above this when the start step was skipped. */
  minEndAlone: number
  /** The resting arm's own reading becomes 0° (shoulder adduction/abduction; see restZero). */
  zeroAtRest?: boolean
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
  /** Each arm's resting reading taken as 0°, when the movement does that. */
  rest: Record<Side, number | null>
}

export interface SessionOptions {
  setupMs: number
  holdMs: number
  settleMs: number
  celebrateMs: number
  switchMs: number
  /** The reading is the best position held at least this long within the hold. */
  sustainMs: number
  /** How long the arm (or hand) may go unseen before the hold restarts; shorter gaps are skipped. Timed, so it is the same at any frame rate. */
  unseenGapMs: number
  /** How long the position may be wrong, or the pose out of its zone, before the hold restarts. */
  badGapMs: number
  /** 'new' = DIGITS-style zone hold with a quality vote; 'old' = ±3°, any bad frame restarts. */
  holds: 'new' | 'old'
}

// Timings follow DIGITS' hand assessment: 3 s holds, 1.5 s "well done"; the grace to get into
// the pose is 2.5 s (DIGITS: 1.5 s; testers needed more time to reach the position).
export const SESSION_DEFAULTS: SessionOptions = {
  setupMs: 1000,
  holdMs: 3000,
  settleMs: 2500,
  celebrateMs: 1500,
  switchMs: 3000,
  // Half the hold: long enough to average out sway, short enough to catch a limit reached late
  // (tools/compare_holds.mjs).
  sustainMs: 1500,
  unseenGapMs: 500,
  badGapMs: 500,
  holds: 'new',
}

/**
 * The hand model loses the hand for a moment more often than the body model loses the arm, and the
 * hand movements run two models a frame (12–15 fps, 30 for the arm), so the 15-frame gap they had
 * until records-v4 was about 1 s. At 0.5 s, a hold at 93% restarted when the hand came back 1.4 s
 * later on a replayed upright wrist clip; at 1.5 s it finished (tools in rom-mvp-diag-data/wrist-upright).
 */
export const HAND_UNSEEN_GAP_MS = 1500

const emptyResults = (): Record<Side, ArmResult> => ({
  left: { start: null, end: null },
  right: { start: null, end: null },
})

/**
 * The whole guided assessment: get in position, then for each arm hold the start pose and
 * the end pose, with a short "well done" between steps and a pause between arms.
 * Pure logic: fed one frame at a time, so it can be tested without a camera.
 */
export class RomSession {
  private readonly options: SessionOptions
  private readonly hold: ZoneHold
  private readonly setupHold: ZoneHold
  private readonly strict: StrictHold
  private readonly vote = new QualityVote()
  private readonly zoneVote = new QualityVote()
  /** When the arm was last seen in this phase (null: not yet). */
  private seenAt: number | null = null
  /** The last frame of this step that was seen, in position and in its zone (null: none yet). */
  private goodAt: number | null = null
  private phase: Phase = 'intro'
  private steps: StepDef[] = []
  private stepIndex = 0
  private phaseStart = 0
  private progress = 0
  private results = emptyResults()
  private rest: Record<Side, number | null> = { left: null, right: null }
  private lastReading: number | null = null
  private now = 0
  private limits: EndLimits = { maxStart: 60, minChange: 30, minEndAlone: 60 }

  constructor(options: Partial<SessionOptions> = {}) {
    this.options = { ...SESSION_DEFAULTS, ...options }
    this.hold = new ZoneHold(this.options.holdMs, this.options.sustainMs)
    this.setupHold = new ZoneHold(this.options.setupMs, this.options.sustainMs)
    this.strict = new StrictHold(this.options.holdMs)
  }

  begin(arms: Side[], limits: EndLimits = this.limits): void {
    this.limits = limits
    this.steps = arms.flatMap((arm) => [
      { arm, pose: 'start' as const },
      { arm, pose: 'end' as const },
    ])
    this.results = emptyResults()
    this.rest = { left: null, right: null }
    this.lastReading = null
    this.stepIndex = 0
    this.vote.reset()
    this.enter('setup')
  }

  /** Moves on without a reading for this step. */
  skip(): void {
    if (!canSkip(this.phase)) return
    this.lastReading = null
    this.advance()
  }

  restart(): void {
    this.phase = 'intro'
    this.steps = []
    this.progress = 0
  }

  update(raw: number | null, positionOk: boolean, timeMs: number): SessionState {
    this.now = timeMs
    // Once the resting arm is measured, readings count from it.
    const arm = this.steps[this.stepIndex]?.arm
    const angle = raw === null || !arm ? raw : fromRest(raw, this.rest[arm])
    const elapsed = timeMs - this.phaseStart
    const o = this.options
    // One jittery frame can't stop a hold: most recent frames must agree the position is bad.
    // A frame where the arm (or hand) isn't seen tells nothing about the position, so it gets no
    // vote; gaps longer than unseenGapMs count as a bad position.
    if (angle !== null || this.seenAt === null) this.seenAt = timeMs
    const lost = this.lost()
    const voted = angle === null ? !lost && this.vote.current() : this.vote.update(positionOk)
    const ok = o.holds === 'old' ? positionOk : voted

    if (this.phase === 'setup') {
      // A frame where the arm or hand isn't seen tells nothing about the position: it doesn't count
      // toward the 1 s, it only waits (with the hand's 1.5 s gap, unseen frames alone filled it).
      const waits = o.holds === 'new' && angle === null && !lost
      const r = waits ? this.setupHold.pause(timeMs) : this.setupHold.update(ok ? 0 : null, timeMs, 'nearZero')
      this.progress = r.progress
      if (r.held !== null) this.enter('step')
    } else if (this.phase === 'step') {
      const r = this.stepFrame(angle, ok, positionOk, elapsed >= o.settleMs, timeMs)
      this.progress = r.progress
      if (r.held !== null) this.record(r.held)
    } else if (this.phase === 'celebrate' && elapsed >= o.celebrateMs) {
      this.advance()
    } else if (this.phase === 'switch' && elapsed >= o.switchMs) {
      this.enter('setup')
    }
    return this.state()
  }

  private stepFrame(angle: number | null, ok: boolean, positionOk: boolean, settled: boolean, timeMs: number) {
    const inZone = angle !== null && this.eligible(angle)
    const best = this.steps[this.stepIndex].pose === 'start' ? 'nearZero' : 'max'
    if (this.options.holds === 'old') {
      return this.strict.update(settled && positionOk && inZone ? angle : null, timeMs)
    }
    // DIGITS-style: the hold runs while the pose is in its zone. When most recent frames agree it
    // left the zone or the position is wrong, or the arm isn't seen, the bar pauses: it keeps its
    // progress and those frames aren't read. It restarts only once that has lasted the allowed gap.
    const zoneOk = angle === null ? true : this.zoneVote.update(inZone)
    if (!settled) return this.hold.update(null, timeMs, best)
    if (!ok || !zoneOk || angle === null) {
      this.goodAt ??= timeMs
      const allowed = angle === null ? this.options.unseenGapMs : this.options.badGapMs
      if (timeMs - this.goodAt > allowed) return this.hold.update(null, timeMs, best)
      return { progress: this.progress, held: null }
    }
    this.goodAt = timeMs
    if (inZone) return this.hold.update(angle, timeMs, best)
    return { progress: this.progress, held: null }
  }

  /** The arm unseen for longer than the allowed gap (timed from the last frame it was seen, or the phase's first frame). */
  private lost(): boolean {
    return this.seenAt !== null && this.now - this.seenAt > this.options.unseenGapMs
  }

  private eligible(angle: number): boolean {
    const step = this.steps[this.stepIndex]
    // Start poses sit near 0°; some movements read negative when the arm goes the other way.
    if (step.pose === 'start') return Math.abs(angle) <= this.limits.maxStart
    const start = this.results[step.arm].start
    return start === null ? angle >= this.limits.minEndAlone : angle >= start + this.limits.minChange
  }

  private record(held: number) {
    const step = this.steps[this.stepIndex]
    const restLean = step.pose === 'start' && this.limits.zeroAtRest === true && isRestLean(held)
    if (restLean) this.rest[step.arm] = held
    const reading = restLean ? 0 : held
    this.results[step.arm][step.pose] = reading
    this.lastReading = reading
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
    this.seenAt = null
    this.goodAt = null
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
      rest: { ...this.rest },
    }
  }
}
