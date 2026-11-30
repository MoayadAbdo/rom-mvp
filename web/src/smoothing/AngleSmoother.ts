import { OneEuroFilter } from './OneEuroFilter'
import { RollingWindow } from './RollingWindow'

export interface SmootherOptions {
  /** Frames in the short median that throws out single bad frames. */
  medianFrames: number
  /** Frames to keep the last value when the arm is briefly lost. */
  holdFrames: number
  /** Readings needed before showing a value; hides the model's unsettled first frames. */
  minSamples: number
  /** One Euro settings: steadiness when still (Hz) and how fast it loosens when moving. */
  minCutoff: number
  beta: number
}

// For the number on screen only (readings use the raw angle). Chosen on real exercise videos
// (tools/tune_stabilizer.mjs): almost as steady as the stronger setting, with less lag.
export const DEFAULT_SMOOTHING: SmootherOptions = {
  medianFrames: 3,
  holdFrames: 15,
  minSamples: 3,
  minCutoff: 1,
  beta: 0.1,
}

/** Short median (drops bad frames) → One Euro filter (steady when still, quick when moving). */
export class AngleSmoother {
  private readonly window: RollingWindow
  private readonly filter: OneEuroFilter
  private shown: number | null = null
  private missing = 0
  private count = 0

  constructor(private readonly options: SmootherOptions = DEFAULT_SMOOTHING) {
    this.window = new RollingWindow(options.medianFrames)
    this.filter = new OneEuroFilter(options.minCutoff, options.beta)
  }

  /** Feed one frame (null = arm not seen). Returns the value to show, or null. */
  update(value: number | null, timeMs: number): number | null {
    if (value === null) {
      this.missing += 1
      if (this.missing > this.options.holdFrames) this.reset()
      return this.ready() ? this.shown : null
    }
    this.missing = 0
    this.count += 1
    this.window.push(value)
    this.shown = this.filter.update(this.window.median(), timeMs)
    return this.ready() ? this.shown : null
  }

  private ready() {
    return this.count >= this.options.minSamples && this.shown !== null
  }

  reset(): void {
    this.window.reset()
    this.filter.reset()
    this.shown = null
    this.missing = 0
    this.count = 0
  }
}
