import type { Point3D } from '../geometry/types'

export interface PoseFrame {
  /** Picture points in MediaPipe's 33-point layout, normalized 0–1. Used for angles and drawing. */
  image: Point3D[]
  /** The model's 3D guess in metres, when it has one. Shown for comparison only. */
  world?: Point3D[]
  /** How many people are in view (only the followed one is measured). */
  people: number
}

/** Any pose model the app can use. */
export interface PoseTracker {
  /** The followed person's pose, or null if they aren't seen this frame. */
  track(video: HTMLVideoElement, timestampMs: number): Promise<PoseFrame | null>
  /** Follow the person at this point (picture coordinates 0–1, not mirrored). */
  lockAt(x: number, y: number): void
  /** Forget whom it followed: a new assessment starts. */
  reset?(): void
  dispose(): void
}
