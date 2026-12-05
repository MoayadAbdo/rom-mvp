import type { InferenceSession } from 'onnxruntime-web'
import { allBoxes, DET_SIZE, detectorInput, type Box } from './rtmImage'
import type { TensorFactory } from './tensor'

/** RTMDet-nano: finds the people (person model) or the hands (hand model) in the picture. */
export class BoxFinder {
  private readonly canvas = new OffscreenCanvas(DET_SIZE, DET_SIZE)

  constructor(
    private readonly session: InferenceSession,
    private readonly tensor: TensorFactory,
  ) {}

  /** Everything found, in source pixels. */
  async findAll(source: CanvasImageSource, w: number, h: number): Promise<Box[]> {
    const input = detectorInput(source, w, h, this.canvas)
    const out = await this.session.run({
      [this.session.inputNames[0]]: this.tensor('float32', input.data, [1, 3, DET_SIZE, DET_SIZE]),
    })
    return allBoxes(out[this.session.outputNames[0]].data as Float32Array, input.scale)
  }

  dispose(): void {
    void this.session.release()
  }
}
