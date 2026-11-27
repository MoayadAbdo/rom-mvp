import { RollingWindow } from './RollingWindow'

/** Median of recent readings. Rides over short dropouts instead of blanking the number. */
export class AngleSmoother {
  private readonly window: RollingWindow
  private missing = 0
  private count = 0

  /**
   * @param minSamples readings needed before showing a value; hides the model's
   *   unsettled first frames after the arm appears.
   */
  constructor(
    windowSize: number,
    private readonly holdFrames: number,
    private readonly minSamples = 5,
  ) {
    this.window = new RollingWindow(windowSize)
  }

  /** Feed one frame (null = arm not seen). Returns the value to show, or null. */
  update(value: number | null): number | null {
    if (value === null) {
      this.missing += 1
      if (this.missing > this.holdFrames) this.reset()
    } else {
      this.missing = 0
      this.count += 1
      this.window.push(value)
    }
    const median = this.window.median()
    return this.count < this.minSamples || Number.isNaN(median) ? null : median
  }

  reset(): void {
    this.window.reset()
    this.missing = 0
    this.count = 0
  }
}
