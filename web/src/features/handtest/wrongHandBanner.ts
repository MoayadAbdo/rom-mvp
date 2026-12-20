import type { StepFrame } from './readStep'

/**
 * The other hand's frames are refused at once, but its banner waits until that has lasted this long:
 * on the owner's recording his own hand flashed "Use your … hand" for a frame or two at a time.
 */
const WRONG_HAND_MS = 500

/** The banner for each frame: "Use your … hand" only once the wrong hand has lasted 0.5 s, every other fix at once. */
export class WrongHandBanner {
  private since: number | null = null

  show(frame: StepFrame, t: number): string | null {
    if (!frame.wrongHand) {
      this.since = null
      return frame.fix
    }
    this.since ??= t
    return t - this.since >= WRONG_HAND_MS ? frame.fix : null
  }
}
