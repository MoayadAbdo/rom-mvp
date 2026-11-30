const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]

/**
 * The earlier hold rule, kept only so it can be compared live (?holds=old):
 * the angle must stay within ±tolerance of where the hold started, and any bad frame restarts it.
 */
export class StrictHold {
  private start: number | null = null
  private anchor = 0
  private values: number[] = []

  constructor(
    private readonly holdMs = 3000,
    private readonly tolerance = 3,
  ) {}

  update(angle: number | null, timeMs: number): { progress: number; held: number | null } {
    if (angle === null) {
      this.reset()
      return { progress: 0, held: null }
    }
    if (this.start === null || Math.abs(angle - this.anchor) > this.tolerance) {
      this.start = timeMs
      this.anchor = angle
      this.values = []
    }
    this.values.push(angle)
    const progress = Math.min(1, (timeMs - this.start) / this.holdMs)
    if (progress < 1) return { progress, held: null }
    const held = median(this.values)
    this.reset()
    return { progress: 1, held }
  }

  reset(): void {
    this.start = null
    this.values = []
  }
}
