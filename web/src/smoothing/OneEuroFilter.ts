/**
 * One Euro filter (Casiez et al., CHI 2012): smooths hard when the value is still,
 * and follows quickly when it moves, so there is less lag than a plain average.
 */
export class OneEuroFilter {
  private value: number | null = null
  private speed = 0
  private lastTime = 0

  /**
   * @param minCutoff Hz; lower = steadier when still
   * @param beta how fast the smoothing loosens as speed rises
   * @param speedCutoff Hz; smoothing of the speed estimate itself
   */
  constructor(
    private readonly minCutoff = 1,
    private readonly beta = 0.02,
    private readonly speedCutoff = 1,
  ) {}

  private static alpha(cutoffHz: number, dtSec: number) {
    const tau = 1 / (2 * Math.PI * cutoffHz)
    return 1 / (1 + tau / dtSec)
  }

  update(x: number, timeMs: number): number {
    if (this.value === null) {
      this.value = x
      this.lastTime = timeMs
      return x
    }
    const dt = Math.max((timeMs - this.lastTime) / 1000, 1e-3)
    this.lastTime = timeMs
    const rawSpeed = (x - this.value) / dt
    this.speed += OneEuroFilter.alpha(this.speedCutoff, dt) * (rawSpeed - this.speed)
    const cutoff = this.minCutoff + this.beta * Math.abs(this.speed)
    this.value += OneEuroFilter.alpha(cutoff, dt) * (x - this.value)
    return this.value
  }

  reset(): void {
    this.value = null
    this.speed = 0
  }
}
