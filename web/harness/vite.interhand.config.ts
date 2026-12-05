import { defineConfig, mergeConfig } from 'vite'
import base from '../vite.config'

// A static build of the harness page for long runs (the dev server reloads pages when its connection drops).
// cd web && npx vite build --config harness/vite.interhand.config.ts
// npx vite preview --config harness/vite.interhand.config.ts --port 5181 --strictPort --host 127.0.0.1
export default mergeConfig(
  base,
  defineConfig({
    root: new URL('..', import.meta.url).pathname,
    build: { outDir: process.env.IH_OUT ?? '/tmp/rom-harness-interhand', emptyOutDir: true, rollupOptions: { input: new URL('./index.html', import.meta.url).pathname } },
    preview: { host: '127.0.0.1' },
  }),
)
