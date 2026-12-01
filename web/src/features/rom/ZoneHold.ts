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
 * Times a hold the way DIGITS does: the clock runs while the pose stays in its target zone,
 * so wobble inside the zone doesn't restart it; leaving the zone does.
 */
export class ZoneHold {
  private start: number | null = null
  private samples: Sample[] = []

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
    this.samples.push({ t: timeMs, angle })
    const progress = Math.min(1, (timeMs - this.start) / this.holdMs)
    if (progress < 1) return { progress, held: null }
    const held = bestSustained(this.samples, this.sustainMs, best)
    this.reset()
    return { progress: 1, held }
  }

  reset(): void {
    this.start = null
    this.samples = []
  }
}
