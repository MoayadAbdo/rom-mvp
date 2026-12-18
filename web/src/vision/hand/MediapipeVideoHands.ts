import type { HandLandmarker, HandLandmarkerResult } from '@mediapipe/tasks-vision'
import type { Box } from '../rtm/rtmImage'
import type { FoundHand, HandFinder, HandModel, HandPoints } from './HandModel'
import { mediapipeHand } from './mediapipeHand'

/**
 * Google's MediaPipe Hand Landmarker on the whole camera picture, in its video mode (it finds hands
 * itself and follows them from frame to frame). One run per frame serves both jobs: the hands it
 * found (as boxes, to pick the measured one) and the points of the hand in a given box.
 */
export class MediapipeVideoHands implements HandModel, HandFinder {
  private last: { frame: number; timeMs: number; hands: FoundHand[] } | null = null

  constructor(private readonly landmarker: HandLandmarker) {}

  async findAll(source: CanvasImageSource, w: number, h: number): Promise<Box[]> {
    return this.hands(source, w, h).map((hand) => boxOf(hand.points))
  }

  async find(source: CanvasImageSource, box: Box): Promise<FoundHand | null> {
    const { w, h } = size(source)
    const hands = this.hands(source, w, h)
    const cx = (box.x1 + box.x2) / 2
    const cy = (box.y1 + box.y2) / 2
    const centre = (hand: FoundHand) => {
      const b = boxOf(hand.points)
      return Math.hypot((b.x1 + b.x2) / 2 - cx, (b.y1 + b.y2) / 2 - cy)
    }
    return hands.length ? hands.reduce((a, b) => (centre(b) < centre(a) ? b : a)) : null
  }

  dispose(): void {
    this.landmarker.close()
  }

  /** The hands in this frame, run once per video frame (the finder and the points share it). */
  private hands(source: CanvasImageSource, w: number, h: number): FoundHand[] {
    const frame = (source as HTMLVideoElement).currentTime ?? -1
    if (this.last && frame >= 0 && this.last.frame === frame) return this.last.hands
    // Video mode needs rising timestamps.
    const timeMs = Math.max(performance.now(), (this.last?.timeMs ?? 0) + 1)
    const result: HandLandmarkerResult = this.landmarker.detectForVideo(source as HTMLVideoElement, timeMs)
    const hands = result.landmarks.map((hand, i) => mediapipeHand(hand, result.handedness[i]?.[0], result.worldLandmarks[i], w, h))
    this.last = { frame, timeMs, hands }
    return hands
  }
}

function size(source: CanvasImageSource) {
  const v = source as HTMLVideoElement
  return { w: v.videoWidth || (source as HTMLCanvasElement).width, h: v.videoHeight || (source as HTMLCanvasElement).height }
}

function boxOf(points: HandPoints): Box {
  const xs = points.map((p) => p.x)
  const ys = points.map((p) => p.y)
  return { x1: Math.min(...xs), y1: Math.min(...ys), x2: Math.max(...xs), y2: Math.max(...ys), score: 1 }
}
