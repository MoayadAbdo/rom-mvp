import type { Vector3 } from '../../geometry/types'
import type { FoundHand, HandIdentity } from './HandModel'

/** The parts of MediaPipe's hand result used here (structural, so tests need no MediaPipe). */
export interface MediapipeLandmark {
  x: number
  y: number
  z: number
  /** Unset for MediaPipe's hand model; used only if a model ever fills it. */
  presence?: number
}
export interface MediapipeCategory {
  categoryName: string
  score: number
}

const SIDES: Record<string, HandIdentity['side']> = { Left: 'left', Right: 'right' }

/**
 * One MediaPipe hand as a FoundHand. The handedness score says how sure the model is which hand it
 * is, not where any point is, so it never becomes a point's score. MediaPipe's hand model gives no
 * score per point, so points are "placed" (1) unless it gives a presence for every point.
 * Handedness is the person's own side when the picture isn't mirrored (MediaPipe's note; InterHand2.6M:
 * 98.7% of 8,582 hands). `x`, `y` are 0–1 of the picture given; w, h turn them into pixels.
 */
export function mediapipeHand(
  landmarks: MediapipeLandmark[],
  handedness: MediapipeCategory | undefined,
  world: Vector3[] | undefined,
  w: number,
  h: number,
): FoundHand {
  const presence = landmarks.every((p) => Number.isFinite(p.presence))
  const side = handedness ? SIDES[handedness.categoryName] : undefined
  return {
    points: landmarks.map((p) => ({ x: p.x * w, y: p.y * h, score: presence ? p.presence! : 1 })),
    pointScores: presence,
    ...(side && handedness ? { identity: { side, score: handedness.score } } : {}),
    ...(world?.length === landmarks.length ? { world: world.map(({ x, y, z }) => ({ x, y, z })) } : {}),
  }
}
