import type { Side } from '../../features/body/side'
import type { Vector3 } from '../../geometry/types'
import type { Box, Keypoint } from '../rtm/rtmImage'

/** 21 hand points (MediaPipe / COCO-WholeBody order), in source pixels. */
export type HandPoints = Keypoint[]

export const HAND = { wrist: 0, thumbCmc: 1, indexMcp: 5, middleMcp: 9, ringMcp: 13, littleMcp: 17 } as const

/** Which hand the model takes it for (the person's own side, in an unmirrored picture), and its score for that guess. */
export interface HandIdentity {
  side: Side
  score: number
}

/**
 * What the model says about the hand besides its picture points. Each value has its own source and
 * none stands in for another: the identity score is not a point's confidence, and world points are
 * never mixed with picture points.
 */
export interface HandFacts {
  /** False when the model gives no score per point (MediaPipe): every point's score is then 1, "placed", not "sure". */
  pointScores: boolean
  identity?: HandIdentity
  /** MediaPipe's 3D points in metres: origin near the hand's middle, axes as the camera's (x right, y down, z away). */
  world?: Vector3[]
}

/** One hand as the model found it: its points in source pixels, and what else the model said. */
export interface FoundHand extends HandFacts {
  points: HandPoints
}

/** Finds the hand's points inside a box around it (the box comes from the body model's arm). */
export interface HandModel {
  find(source: CanvasImageSource, box: Box, timeMs?: number): Promise<FoundHand | null>
  dispose(): void
}

/** Finds hands anywhere in the picture: boxes in source pixels. */
export interface HandFinder {
  findAll(source: CanvasImageSource, w: number, h: number): Promise<Box[]>
  dispose(): void
}
