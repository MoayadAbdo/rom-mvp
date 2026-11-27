// Copies MediaPipe's runtime files into public/ so they are served with the app.
// (ONNX Runtime's .wasm is found and bundled by Vite itself.)
import { cpSync } from 'node:fs'

cpSync('node_modules/@mediapipe/tasks-vision/wasm', 'public/wasm', { recursive: true })

