import type { Point3D } from '../geometry/types'
import type { PoseFrame, PoseTracker } from './PoseTracker'

interface LandmarkerResult {
  landmarks: Point3D[][]
  worldLandmarks: Point3D[][]
}

export interface Landmarker {
  detectForVideo(video: HTMLVideoElement, timestampMs: number): LandmarkerResult
  close(): void
}

export class MediapipeTracker implements PoseTracker {
  constructor(private readonly landmarker: Landmarker) {}

  async track(video: HTMLVideoElement, timestampMs: number): Promise<PoseFrame | null> {
    const result = this.landmarker.detectForVideo(video, timestampMs)
    const image = result.landmarks[0]
    const world = result.worldLandmarks[0]
    return image && world ? { image, world } : null
  }

  dispose(): void {
    this.landmarker.close()
  }
}
