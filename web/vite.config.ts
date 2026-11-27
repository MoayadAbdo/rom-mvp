import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // ONNX Runtime loads its own runtime files; pre-bundling breaks their paths.
  optimizeDeps: { exclude: ['onnxruntime-web'] },
})
