import type { Point3D } from '../geometry/types'

export interface PoseFrame {
  /** Normalized image points (0–1), used for drawing. */
  image: Point3D[]
  /** 3D points in meters, hip-centered, used for angles. */
  world: Point3D[]
}

interface LandmarkerResult {
  landmarks: Point3D[][]
  worldLandmarks: Point3D[][]
}

export interface Landmarker {
  detectForVideo(video: HTMLVideoElement, timestampMs: number): LandmarkerResult
  close(): void
}

export class PoseTracker {
  constructor(private readonly landmarker: Landmarker) {}

  track(video: HTMLVideoElement, timestampMs: number): PoseFrame | null {
    const result = this.landmarker.detectForVideo(video, timestampMs)
    const image = result.landmarks[0]
    const world = result.worldLandmarks[0]
    return image && world ? { image, world } : null
  }

  dispose(): void {
    this.landmarker.close()
  }
}
