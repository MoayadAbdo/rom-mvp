import type { Point3D } from '../geometry/types'

export interface PoseFrame {
  /** Picture points in MediaPipe's 33-point layout, normalized 0–1. Used for angles and drawing. */
  image: Point3D[]
  /** The model's 3D guess in metres, when it has one. Shown for comparison only. */
  world?: Point3D[]
}

/** Any pose model the app can use. */
export interface PoseTracker {
  track(video: HTMLVideoElement, timestampMs: number): Promise<PoseFrame | null>
  dispose(): void
}
