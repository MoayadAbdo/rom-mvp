import type { PoseFrame, PoseTracker } from './PoseTracker'
import type { RtmPoseTracker } from './rtm/RtmPoseTracker'

/** Feeds live video frames to RTMPose. */
export class RtmVideoTracker implements PoseTracker {
  constructor(private readonly rtm: RtmPoseTracker) {}

  async track(video: HTMLVideoElement): Promise<PoseFrame | null> {
    const { image, people } = await this.rtm.track(video, video.videoWidth, video.videoHeight)
    return image ? { image, people } : null
  }

  lockAt(x: number, y: number): void {
    this.rtm.lockAt(x, y)
  }

  reset(): void {
    this.rtm.reset()
  }

  dispose(): void {
    this.rtm.dispose()
  }
}
