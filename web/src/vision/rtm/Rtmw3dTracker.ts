import type { InferenceSession } from 'onnxruntime-web'
import type { Point3D } from '../../geometry/types'
import type { PersonFinder } from './PersonFinder'
import { cropFor, poseInput, toSource, type InputSize } from './rtmImage'
import { COCO_TO_MEDIAPIPE, toMediapipeLayout, type TensorFactory } from './tensor'

const SIZE: InputSize = { width: 288, height: 384 }
const WHOLE_BODY_POINTS = 133

// mmpose RTMW3D defaults (projects/rtmpose3d): average pelvis depth in training data,
// and the default camera focal length in pixels used to turn picture points into metres.
const ROOT_DEPTH_M = 5.14388
const FOCAL_PX = [1145.04940459, 1143.78109572]

export interface Pose3D {
  image: Point3D[]
  world: Point3D[]
}

/** RTMW3D: 133 whole-body joints with depth. Uses the 17 body joints. */
export class Rtmw3dTracker {
  private readonly canvas = new OffscreenCanvas(SIZE.width, SIZE.height)

  constructor(
    private readonly finder: PersonFinder,
    private readonly pose: InferenceSession,
    private readonly tensor: TensorFactory,
  ) {}

  async track(source: CanvasImageSource, w: number, h: number): Promise<Pose3D | null> {
    const boxes = await this.finder.findAll(source, w, h)
    const box = boxes.reduce<(typeof boxes)[number] | null>((a, b) => (a && a.score >= b.score ? a : b), null)
    if (!box) return null
    const crop = cropFor(box, SIZE)
    const out = await this.pose.run({
      [this.pose.inputNames[0]]: this.tensor('float32', poseInput(source, crop, SIZE, this.canvas), [1, 3, SIZE.height, SIZE.width]),
    })
    const keypoints = out.keypoints.data as Float32Array // [133, 3]: crop pixels x, y; depth in metres
    const scores = out.scores.data as Float32Array
    if (keypoints.length < WHOLE_BODY_POINTS * 3) return null

    const image: Point3D[] = []
    const world: Point3D[] = []
    for (let k = 0; k < COCO_TO_MEDIAPIPE.length; k++) {
      const p = toSource(keypoints[3 * k], keypoints[3 * k + 1], crop, SIZE)
      const depth = keypoints[3 * k + 2] + ROOT_DEPTH_M
      image.push({ x: p.x / w, y: p.y / h, z: 0, visibility: scores[k] })
      // Back-project with mmpose's default camera: centre of the picture, fixed focal length.
      world.push({
        x: ((p.x - w / 2) / FOCAL_PX[0]) * depth,
        y: ((p.y - h / 2) / FOCAL_PX[1]) * depth,
        z: depth,
        visibility: scores[k],
      })
    }
    return { image: toMediapipeLayout(image), world: toMediapipeLayout(world) }
  }

  dispose(): void {
    this.finder.dispose()
    void this.pose.release()
  }
}
