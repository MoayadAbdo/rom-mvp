const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]

/**
 * Times a still hold: the angle must stay within `tolerance` for `holdMs`.
 * Returns the held (median) angle once complete. Any wobble, lost frame or
 * bad position starts it over.
 */
export class HoldDetector {
  private start: number | null = null
  private anchor = 0
  private values: number[] = []

  constructor(
    private readonly holdMs: number,
    private readonly tolerance: number,
  ) {}

  /** Feed a frame. `angle` null means "doesn't count right now". */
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
