import type { InferenceSession } from 'onnxruntime-web'
import type { TargetLock } from '../../features/body/TargetLock'
import type { Point3D } from '../../geometry/types'
import type { BoxFinder } from './BoxFinder'
import { cropFor, decodeSimcc, poseInput, type InputSize } from './rtmImage'
import { COCO_TO_MEDIAPIPE, toMediapipeLayout, type TensorFactory } from './tensor'

/** The joint model's input size; each RTMPose download is made for one size. */
export const SMALL_INPUT: InputSize = { width: 192, height: 256 }

export interface RtmResult {
  /** The followed person's joints in MediaPipe layout (0–1), or null if they aren't seen. */
  image: Point3D[] | null
  /** How many people are in view. */
  people: number
}

/** RTMPose (2D): 17 body joints for the person the lock follows. Other people are never measured. */
export class RtmPoseTracker {
  private readonly canvas: OffscreenCanvas

  constructor(
    private readonly finder: BoxFinder,
    private readonly pose: InferenceSession,
    private readonly tensor: TensorFactory,
    private readonly lock: TargetLock,
    private readonly size: InputSize = SMALL_INPUT,
  ) {
    this.canvas = new OffscreenCanvas(size.width, size.height)
  }

  async track(source: CanvasImageSource, w: number, h: number): Promise<RtmResult> {
    const boxes = await this.finder.findAll(source, w, h)
    const index = this.lock.choose(boxes.map((b) => ({ x1: b.x1 / w, y1: b.y1 / h, x2: b.x2 / w, y2: b.y2 / h })))
    if (index < 0) return { image: null, people: boxes.length }

    const size = this.size
    const crop = cropFor(boxes[index], size)
    const out = await this.pose.run({
      [this.pose.inputNames[0]]: this.tensor('float32', poseInput(source, crop, size, this.canvas), [1, 3, size.height, size.width]),
    })
    const [xName, yName] = this.pose.outputNames
    const keypoints = decodeSimcc(
      out[xName].data as Float32Array,
      out[yName].data as Float32Array,
      COCO_TO_MEDIAPIPE.length,
      crop,
      size,
    )
    const image = toMediapipeLayout(keypoints.map((k) => ({ x: k.x / w, y: k.y / h, z: 0, visibility: k.score })))
    return { image, people: boxes.length }
  }

  /** Follow the person at this point (picture coordinates 0–1). */
  lockAt(x: number, y: number): void {
    this.lock.lockAt(x, y)
  }

  reset(): void {
    this.lock.reset()
  }

  dispose(): void {
    this.finder.dispose()
    void this.pose.release()
  }
}
