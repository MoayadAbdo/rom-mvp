// The real app, run through many assessments in a row (fake camera), the way a therapist does:
// home, a joint, back, the next joint. Counts how often a model is loaded and records any failure.
// Run: CHROME_EXTRA="--use-fake-device-for-media-stream --use-fake-ui-for-media-stream" PAGE=harness/repeat.html
//      HARNESS_ORIGIN=http://localhost:5174 tools/run-harness.sh "rounds=10" repeat-10
import { HandLandmarker } from '@mediapipe/tasks-vision'
import * as ort from 'onnxruntime-web'
import { createRoot } from 'react-dom/client'
import '../src/index.css'
import { onDeviceDeps } from '../src/app/deps'
import Root from '../src/Root'
import '../src/records.css'

const q = new URLSearchParams(location.search)
const name = q.get('name') ?? 'repeat'
const ORDER = ['Shoulder', 'Elbow', 'Wrist', 'Forearm', 'Fingers', 'Hand test']
const rounds = Number(q.get('rounds') ?? 10)

const loads = { onnx: 0, mediapipeHands: 0 }
const ortCreate = ort.InferenceSession.create.bind(ort.InferenceSession)
;(ort.InferenceSession as { create: unknown }).create = (...args: Parameters<typeof ortCreate>) => {
  loads.onnx++
  return ortCreate(...args)
}
const handCreate = HandLandmarker.createFromOptions.bind(HandLandmarker)
;(HandLandmarker as { createFromOptions: unknown }).createFromOptions = (...args: Parameters<typeof handCreate>) => {
  loads.mediapipeHands++
  return handCreate(...args)
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
const text = () => document.body.innerText

async function until(test: () => boolean, ms: number) {
  const start = performance.now()
  while (performance.now() - start < ms) {
    if (test()) return true
    await wait(200)
  }
  return false
}

async function main() {
  if (!location.hash) history.replaceState(null, '', `${location.pathname}${location.search}#/measure`)
  createRoot(document.getElementById('root')!).render(<Root deps={onDeviceDeps()} />)
  const rows = []
  for (let i = 0; i < rounds; i++) {
    const joint = ORDER[i % ORDER.length]
    await until(() => document.querySelector('.joint') !== null, 10000)
    const button = [...document.querySelectorAll<HTMLButtonElement>('button.joint')].find((b) => b.querySelector('.joint-name')?.textContent?.startsWith(joint))
    if (!button) {
      rows.push({ round: i + 1, joint, ok: false, error: 'joint button not found' })
      break
    }
    const t0 = performance.now()
    button.click()
    const ready = await until(() => /failed to load/i.test(text()) || (!/Loading( hand)? model/i.test(text()) && !/Loading models/i.test(text()) && document.querySelector('.page-head button') !== null), 90000)
    const failed = /failed to load/i.test(text())
    await wait(2500) // let it run on camera frames
    rows.push({
      round: i + 1,
      joint,
      ok: ready && !failed,
      seconds: Math.round((performance.now() - t0) / 100) / 10,
      onnxLoadsSoFar: loads.onnx,
      mediapipeHandLoadsSoFar: loads.mediapipeHands,
      heapMB: Math.round(((performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? 0) / 1e6),
      error: failed ? (text().match(/[^\n]*failed to load[^\n]*/i)?.[0] ?? 'failed') : null,
    })
    document.querySelector<HTMLButtonElement>('.page-head button')?.click()
    await wait(800)
  }
  await fetch(`http://127.0.0.1:5199/results/${name}`, { method: 'POST', body: JSON.stringify({ data: rows }) })
  document.title = 'done'
}

main()
