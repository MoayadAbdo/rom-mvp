import type { Tensor } from 'onnxruntime-web'
import type { Point3D } from '../../geometry/types'

export type TensorFactory = (type: 'float32', data: Float32Array, dims: number[]) => Tensor

/** COCO body keypoint number → MediaPipe Pose landmark number, so the rest of the app is shared. */
export const COCO_TO_MEDIAPIPE = [0, 2, 5, 7, 8, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]
const MEDIAPIPE_POINTS = 33

/** Places COCO body points into an empty 33-point MediaPipe layout. */
export function toMediapipeLayout(coco: Point3D[]): Point3D[] {
  const points: Point3D[] = Array.from({ length: MEDIAPIPE_POINTS }, () => ({ x: 0, y: 0, z: 0, visibility: 0 }))
  COCO_TO_MEDIAPIPE.forEach((mp, i) => (points[mp] = coco[i]))
  return points
}
