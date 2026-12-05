import type { PoseFrame, PoseTracker } from './PoseTracker'

/** Runs two trackers on the same frame; the second one's result waits in `second`. */
export class PairTracker implements PoseTracker {
  second: PoseFrame | null = null

  constructor(
    private readonly first: PoseTracker,
    private readonly other: PoseTracker,
  ) {}

  async track(video: HTMLVideoElement, timestampMs: number): Promise<PoseFrame | null> {
    const [a, b] = await Promise.all([this.first.track(video, timestampMs), this.other.track(video, timestampMs)])
    this.second = b
    return a
  }

  lockAt(x: number, y: number): void {
    this.first.lockAt(x, y)
    this.other.lockAt(x, y)
  }

  /** Each tracker belongs to its own hook. */
  dispose(): void {}
}
