import type { InferenceSession } from 'onnxruntime-web'
import { DET_SIZE, bestPerson, detectorInput, type Box } from './rtmImage'
import type { TensorFactory } from './tensor'

/** RTMDet-nano: finds the most likely person in the picture. */
export class PersonFinder {
  private readonly canvas = new OffscreenCanvas(DET_SIZE, DET_SIZE)

  constructor(
    private readonly session: InferenceSession,
    private readonly tensor: TensorFactory,
  ) {}

  async find(source: CanvasImageSource, w: number, h: number): Promise<Box | null> {
    const input = detectorInput(source, w, h, this.canvas)
    const out = await this.session.run({
      [this.session.inputNames[0]]: this.tensor('float32', input.data, [1, 3, DET_SIZE, DET_SIZE]),
    })
    return bestPerson(out[this.session.outputNames[0]].data as Float32Array, input.scale)
  }

  dispose(): void {
    void this.session.release()
  }
}
