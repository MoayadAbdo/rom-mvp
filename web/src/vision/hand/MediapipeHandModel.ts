import type { HandLandmarker } from '@mediapipe/tasks-vision'
import { cropFor, type Box, type InputSize } from '../rtm/rtmImage'
import type { HandModel, HandPoints } from './HandModel'

const SIZE: InputSize = { width: 256, height: 256 }

/**
 * MediaPipe Hand Landmarker run on the area around the hand. It finds hands itself; the one
 * whose wrist is nearest the box's wrist end is kept.
 */
export class MediapipeHandModel implements HandModel {
  private readonly canvas: HTMLCanvasElement | OffscreenCanvas = new OffscreenCanvas(SIZE.width, SIZE.height)

  constructor(
    private readonly landmarker: HandLandmarker,
    private readonly video: boolean,
  ) {}

  async find(source: CanvasImageSource, box: Box, timeMs = 0): Promise<HandPoints | null> {
    const crop = cropFor(box, SIZE)
    const ctx = this.canvas.getContext('2d') as OffscreenCanvasRenderingContext2D
    ctx.fillStyle = '#000'
    ctx.fillRect(0, 0, SIZE.width, SIZE.height)
    ctx.drawImage(source, crop.cx - crop.w / 2, crop.cy - crop.h / 2, crop.w, crop.h, 0, 0, SIZE.width, SIZE.height)
    const frame = this.canvas as unknown as HTMLCanvasElement
    const result = this.video ? this.landmarker.detectForVideo(frame, timeMs) : this.landmarker.detect(frame)
    if (!result.landmarks.length) return null
    // The box's center sits past the wrist along the forearm; the hand nearest it is ours.
    const nearest = result.landmarks
      .map((hand) => ({ hand, d: Math.hypot(hand[9].x - 0.5, hand[9].y - 0.5) }))
      .sort((a, b) => a.d - b.d)[0].hand
    return nearest.map((p) => ({
      x: crop.cx - crop.w / 2 + p.x * crop.w,
      y: crop.cy - crop.h / 2 + p.y * crop.h,
      score: 1,
    }))
  }

  dispose(): void {
    this.landmarker.close()
  }
}
