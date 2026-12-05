import type { PoseFrame, PoseTracker } from './PoseTracker'

/** One body model run per frame, shared by several hand trackers (the side-by-side comparison). */
export class SharedPose implements PoseTracker {
  private last: { timeMs: number; frame: Promise<PoseFrame | null> } | null = null

  constructor(private readonly body: PoseTracker) {}

  track(video: HTMLVideoElement, timestampMs: number): Promise<PoseFrame | null> {
    if (this.last?.timeMs !== timestampMs) this.last = { timeMs: timestampMs, frame: this.body.track(video, timestampMs) }
    return this.last.frame
  }

  lockAt(x: number, y: number): void {
    this.body.lockAt(x, y)
  }

  /** The body model belongs to its own hook, which closes it. */
  dispose(): void {}
}
