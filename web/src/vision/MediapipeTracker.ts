import type { PersonBox, TargetLock } from '../features/body/TargetLock'
import type { Point3D } from '../geometry/types'
import { MIN_VISIBILITY } from '../thresholds'
import type { PoseFrame, PoseTracker } from './PoseTracker'

interface LandmarkerResult {
  landmarks: Point3D[][]
  worldLandmarks: Point3D[][]
}

export interface Landmarker {
  detectForVideo(video: HTMLVideoElement, timestampMs: number): LandmarkerResult
  close(): void
}

/** Box around a pose's well-seen points (all points if few are well seen). */
export function boxOf(points: Point3D[]): PersonBox {
  const seen = points.filter((p) => p.visibility >= MIN_VISIBILITY)
  const use = seen.length >= 4 ? seen : points
  const xs = use.map((p) => p.x)
  const ys = use.map((p) => p.y)
  return { x1: Math.min(...xs), y1: Math.min(...ys), x2: Math.max(...xs), y2: Math.max(...ys) }
}

/** MediaPipe Pose, set to find several people; the lock decides which one is followed. */
export class MediapipeTracker implements PoseTracker {
  constructor(
    private readonly landmarker: Landmarker,
    private readonly lock: TargetLock,
  ) {}

  async track(video: HTMLVideoElement, timestampMs: number): Promise<PoseFrame | null> {
    const result = this.landmarker.detectForVideo(video, timestampMs)
    const index = this.lock.choose(result.landmarks.map(boxOf))
    if (index < 0) return null
    const image = result.landmarks[index]
    const world = result.worldLandmarks[index]
    return image && world ? { image, world, people: result.landmarks.length } : null
  }

  lockAt(x: number, y: number): void {
    this.lock.lockAt(x, y)
  }

  reset(): void {
    this.lock.reset()
  }

  dispose(): void {
    this.landmarker.close()
  }
}
