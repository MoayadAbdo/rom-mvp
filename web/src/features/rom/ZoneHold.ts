interface Sample {
  t: number
  angle: number
}

const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]

/** Which held position counts: the one nearest 0° (start poses) or the furthest along (end poses). */
export type Best = 'nearZero' | 'max'
const better = (m: number, than: number, best: Best) => (best === 'max' ? m > than : Math.abs(m) < Math.abs(than))

/**
 * Best position held for at least `sustainMs`: the best of the rolling medians.
 * A brief spike can't win, but slowly reaching the limit and staying there does.
 */
export function bestSustained(samples: Sample[], sustainMs: number, best: Best): number {
  let result: number | null = null
  let from = 0
  for (let i = 0; i < samples.length; i++) {
    while (samples[i].t - samples[from].t > sustainMs) from++
    if (samples[i].t - samples[from].t < sustainMs * 0.8) continue
    const m = median(samples.slice(from, i + 1).map((s) => s.angle))
    if (result === null || better(m, result, best)) result = m
  }
  return result ?? median(samples.map((s) => s.angle))
}

/**
 * A hold only ends once the reading has stopped moving: the last half second's median within this
 * of the half second before. Testers saw the bar fill while the arm was still rising toward its
 * limit (the zone starts 30° past the start, so a slow raise counted as holding).
 */
const STILL_DEG = 4
const HALF_MS = 500
/** ...but a reading that keeps wobbling ends at most this long after the hold time. */
const MAX_EXTRA_MS = 3000

/** Still moving: the median of the last half second differs from the half second before. */
function moving(samples: Sample[], now: number): boolean {
  const last = samples.filter((s) => s.t > now - HALF_MS).map((s) => s.angle)
  const before = samples.filter((s) => s.t <= now - HALF_MS && s.t > now - 2 * HALF_MS).map((s) => s.angle)
  return last.length > 0 && before.length > 0 && Math.abs(median(last) - median(before)) > STILL_DEG
}

/**
 * Times a hold the way DIGITS does: the clock runs while the pose stays in its target zone,
 * so wobble inside the zone doesn't restart it; leaving the zone does. It ends once the pose is
 * held still, not while still moving toward the limit.
 */
export class ZoneHold {
  private start: number | null = null
  private samples: Sample[] = []
  /** When the clock was stopped by a frame that told nothing (null: running). */
  private pausedAt: number | null = null

  constructor(
    private readonly holdMs = 3000,
    private readonly sustainMs = 500,
  ) {}

  /** Feed a frame. `angle` null means "not in the zone right now". */
  update(angle: number | null, timeMs: number, best: Best): { progress: number; held: number | null } {
    if (angle === null) {
      this.reset()
      return { progress: 0, held: null }
    }
    if (this.start === null) this.start = timeMs
    if (this.pausedAt !== null) {
      // The stopped time doesn't count toward the hold.
      this.start += timeMs - this.pausedAt
      this.pausedAt = null
    }
    this.samples.push({ t: timeMs, angle })
    const elapsed = timeMs - this.start
    const progress = Math.min(1, elapsed / this.holdMs)
    if (progress < 1) return { progress, held: null }
    if (moving(this.samples, timeMs) && elapsed < this.holdMs + MAX_EXTRA_MS) return { progress: 0.95, held: null }
    const held = bestSustained(this.samples, this.sustainMs, best)
    this.reset()
    return { progress: 1, held }
  }

  /** A frame that tells nothing (the arm or hand not seen): the clock stops and the progress stays. */
  pause(timeMs: number): { progress: number; held: null } {
    if (this.start === null) return { progress: 0, held: null }
    this.pausedAt ??= timeMs
    return { progress: Math.min(1, (this.pausedAt - this.start) / this.holdMs), held: null }
  }

  reset(): void {
    this.start = null
    this.samples = []
    this.pausedAt = null
  }
}
