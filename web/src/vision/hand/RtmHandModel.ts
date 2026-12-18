import type { InferenceSession } from 'onnxruntime-web'
import { fetchModels } from '../rtm/fetchModel'
import { BoxFinder } from '../rtm/BoxFinder'
import { openSession, ortTensor, type Device } from '../rtm/onnx'
import { cropFor, decodeSimcc, poseInput, type Box, type InputSize } from '../rtm/rtmImage'
import type { TensorFactory } from '../rtm/tensor'
import type { FoundHand, HandFinder, HandModel } from './HandModel'

const SIZE: InputSize = { width: 256, height: 256 }
const POINTS = 21

/** RTMPose-m hand (hand5 training set): 21 points from a box around the hand. */
export class RtmHandModel implements HandModel {
  private readonly canvas = new OffscreenCanvas(SIZE.width, SIZE.height)

  constructor(
    private readonly session: InferenceSession,
    private readonly tensor: TensorFactory,
  ) {}

  /** RTMPose scores every point itself; it doesn't say which hand it is, nor guess depth. */
  async find(source: CanvasImageSource, box: Box): Promise<FoundHand> {
    const crop = cropFor(box, SIZE)
    const input = this.tensor('float32', poseInput(source, crop, SIZE, this.canvas), [1, 3, SIZE.height, SIZE.width])
    const out = await this.session.run({ [this.session.inputNames[0]]: input })
    const [xName, yName] = this.session.outputNames
    return { points: decodeSimcc(out[xName].data as Float32Array, out[yName].data as Float32Array, POINTS, crop, SIZE), pointScores: true }
  }

  dispose(): void {
    void this.session.release()
  }
}

export async function createRtmHandModel(url: string, device: Device = 'gpu'): Promise<RtmHandModel> {
  const [model] = await fetchModels([url])
  return new RtmHandModel(await openSession(model, device), ortTensor)
}

/** RTMDet-nano hand: the hand finder that goes with RTMPose's hand model. */
export async function createRtmHandFinder(url: string, device: Device = 'gpu'): Promise<HandFinder> {
  const [model] = await fetchModels([url])
  return new BoxFinder(await openSession(model, device), ortTensor)
}
