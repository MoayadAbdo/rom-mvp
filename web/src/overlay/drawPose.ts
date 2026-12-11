import { HandLandmarker, PoseLandmarker } from '@mediapipe/tasks-vision'
import { HAND_BASE } from '../features/wrist/handIndex'
import { MIN_VISIBILITY } from '../config'
import type { Point3D } from '../geometry/types'

export function clearOverlay(canvas: HTMLCanvasElement, video: HTMLVideoElement) {
  if (canvas.width !== video.videoWidth) canvas.width = video.videoWidth
  if (canvas.height !== video.videoHeight) canvas.height = video.videoHeight
  canvas.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height)
}

function line(ctx: CanvasRenderingContext2D, points: Point3D[], w: number, h: number) {
  ctx.beginPath()
  points.forEach((p, i) => (i ? ctx.lineTo(p.x * w, p.y * h) : ctx.moveTo(p.x * w, p.y * h)))
  ctx.stroke()
}

/** Draws only points the model is sure about, so unsure ones don't jump around. */
export function drawPose(canvas: HTMLCanvasElement, image: Point3D[], arm: Point3D[]) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const { width: w, height: h } = canvas
  const seen = (p: Point3D) => p.visibility >= MIN_VISIBILITY

  ctx.lineWidth = 3
  ctx.strokeStyle = '#38bdf8'
  for (const { start, end } of PoseLandmarker.POSE_CONNECTIONS) {
    if (seen(image[start]) && seen(image[end])) line(ctx, [image[start], image[end]], w, h)
  }
  // The hand's points, when a wrist movement adds them after the body's.
  if (image.length > HAND_BASE) {
    ctx.lineWidth = 2
    for (const { start, end } of HandLandmarker.HAND_CONNECTIONS) {
      const [a, b] = [image[HAND_BASE + start], image[HAND_BASE + end]]
      if (seen(a) && seen(b)) line(ctx, [a, b], w, h)
    }
  }

  if (arm.every(seen)) {
    ctx.lineWidth = 7
    ctx.strokeStyle = '#e9a825'
    line(ctx, arm, w, h)
  }
}
