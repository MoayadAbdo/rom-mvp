import * as ort from 'onnxruntime-web'
import { onnxReady } from './onnxWasm'
import type { TensorFactory } from './tensor'

export type Device = 'gpu' | 'cpu'

export const ortTensor: TensorFactory = (type, data, dims) => new ort.Tensor(type, data, dims)

/** Opens a model on the GPU (WebGPU) when asked and available, otherwise on the CPU. */
export async function openSession(model: Uint8Array, device: Device) {
  await onnxReady()
  return ort.InferenceSession.create(model, {
    executionProviders: device === 'gpu' && 'gpu' in navigator ? ['webgpu', 'wasm'] : ['wasm'],
  })
}
