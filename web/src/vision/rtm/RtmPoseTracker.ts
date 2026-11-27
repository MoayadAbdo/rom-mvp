import type { InferenceSession } from 'onnxruntime-web'
import type { Point3D } from '../../geometry/types'
import type { PersonFinder } from './PersonFinder'
import { cropFor, decodeSimcc, poseInput, type InputSize } from './rtmImage'
import { COCO_TO_MEDIAPIPE, toMediapipeLayout, type TensorFactory } from './tensor'

const SIZE: InputSize = { width: 192, height: 256 }

/** RTMPose (2D): 17 body joints for the person the finder picked. */
export class RtmPoseTracker {
  private readonly canvas = new OffscreenCanvas(SIZE.width, SIZE.height)

  constructor(
    private readonly finder: PersonFinder,
    private readonly pose: InferenceSession,
    private readonly tensor: TensorFactory,
  ) {}

  /** Joints in MediaPipe layout, normalized 0–1 like MediaPipe's picture points. Null = no person. */
  async track(source: CanvasImageSource, w: number, h: number): Promise<Point3D[] | null> {
    const box = await this.finder.find(source, w, h)
    if (!box) return null
    const crop = cropFor(box, SIZE)
    const out = await this.pose.run({
      [this.pose.inputNames[0]]: this.tensor('float32', poseInput(source, crop, SIZE, this.canvas), [1, 3, SIZE.height, SIZE.width]),
    })
    const [xName, yName] = this.pose.outputNames
    const keypoints = decodeSimcc(
      out[xName].data as Float32Array,
      out[yName].data as Float32Array,
      COCO_TO_MEDIAPIPE.length,
      crop,
      SIZE,
    )
    return toMediapipeLayout(keypoints.map((k) => ({ x: k.x / w, y: k.y / h, z: 0, visibility: k.score })))
  }

  dispose(): void {
    this.finder.dispose()
    void this.pose.release()
  }
}
