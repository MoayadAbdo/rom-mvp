import * as ort from 'onnxruntime-web'
import wasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.jsep.wasm?url'
import { fetchWithRetries } from '../fetchWithRetries'

const RETRIES = { tries: 4, waitMs: 500 }

let ready: Promise<void> | null = null

/**
 * The ONNX engine's WebAssembly file, fetched here with retries and handed to the engine before its
 * first model opens. Left to the engine, one failed download broke it for the page ("previous call
 * to 'initWasm()' failed"), so only a reload helped. A failed fetch isn't kept: Try again fetches again.
 */
export function onnxReady(): Promise<void> {
  ready ??= fetchWithRetries(wasmUrl, RETRIES).then(
    (bytes) => {
      ort.env.wasm.wasmBinary = bytes
    },
    (e: unknown) => {
      ready = null
      throw e
    },
  )
  return ready
}
