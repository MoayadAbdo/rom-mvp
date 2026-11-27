// Test page: runs the app's own pose model, angle, smoothing and view-check code
// on labeled pictures and shaky "videos" made from them.
// Query: ?mode=images|video&model=heavy|full&delegate=CPU|GPU&name=<result>&set=<folder>
import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision'
import {
  HOLD_FRAMES,
  MIN_VISIBILITY,
  POSE_MODELS,
  SMOOTHING_WINDOW,
  WASM_PATH,
  type ModelName,
} from '../src/config'
import {
  armPoints,
  armVisibility,
  elbowFlexion2D,
  elbowFlexion3D,
  type Side,
} from '../src/features/elbow/elbowAngle'
import { shoulderRatio } from '../src/features/elbow/elbowFraming'
import type { Point3D } from '../src/geometry/types'
import { AngleSmoother } from '../src/smoothing/AngleSmoother'

const DATA = 'http://127.0.0.1:5199/data'
const q = new URLSearchParams(location.search)
const mode = q.get('mode') ?? 'images'
const model = (q.get('model') ?? 'heavy') as ModelName
const delegate = (q.get('delegate') ?? 'GPU') as 'CPU' | 'GPU'
const name = q.get('name') ?? `${mode}-${model}-${delegate}`
const set = q.get('set') ?? 'coco-img'
const log = (msg: string) => console.log(`[harness] ${msg}`)

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error(`image failed: ${src}`))
    img.src = src
  })

function armReadings(image: Point3D[], world: Point3D[], side: Side, w: number, h: number) {
  const elbow = armPoints(image, side)[1]
  return {
    angle2d: elbowFlexion2D(image, side, w / h),
    angle3d: elbowFlexion3D(world, side),
    visibility: armVisibility(image, side),
    shoulderRatio: shoulderRatio(image, w / h),
    elbowPx: [elbow.x * w, elbow.y * h],
  }
}

const create = async (runningMode: 'IMAGE' | 'VIDEO') =>
  PoseLandmarker.createFromOptions(await FilesetResolver.forVisionTasks(WASM_PATH), {
    baseOptions: { modelAssetPath: POSE_MODELS[model], delegate },
    runningMode,
    numPoses: 1,
  })

interface Arm { side: Side; label: number; points: number[][] }
interface Item { file: string; arms: Arm[] }

async function runImages() {
  const manifest: Item[] = await (await fetch(`${DATA}/${set}/manifest.json`)).json()
  const landmarker = await create('IMAGE')
  const rows = []
  for (const item of manifest) {
    const img = await loadImage(`${DATA}/${set}/${item.file}`)
    const t0 = performance.now()
    const result = landmarker.detect(img)
    const ms = performance.now() - t0
    const image = result.landmarks[0] as Point3D[] | undefined
    const world = result.worldLandmarks[0] as Point3D[] | undefined
    for (const arm of item.arms) {
      const row: Record<string, unknown> = { file: item.file, side: arm.side, label: arm.label, ms, points: arm.points }
      if (image && world) {
        const other: Side = arm.side === 'left' ? 'right' : 'left'
        Object.assign(row, armReadings(image, world, arm.side, img.width, img.height))
        row.swapped = armReadings(image, world, other, img.width, img.height)
      }
      rows.push(row)
    }
  }
  return rows
}

interface Sequence { name: string; file: string; side: Side; label: number; frames: number; fps: number }

/** Frame n of a shaky, noisy "video" of a still picture. Shifts, zoom and tilt keep angles the same. */
function shakyFrame(canvas: HTMLCanvasElement, img: HTMLImageElement, n: number) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  const { width: w, height: h } = canvas
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, w, h)
  ctx.translate(w / 2 + 0.06 * w * Math.sin(n / 9), h / 2 + 0.06 * h * Math.cos(n / 13))
  ctx.rotate(0.05 * Math.sin(n / 17))
  const zoom = 1.1 + 0.05 * Math.sin(n / 23)
  ctx.scale(zoom, zoom)
  ctx.drawImage(img, -w / 2, -h / 2)
  const pixels = ctx.getImageData(0, 0, w, h)
  for (let i = 0; i < pixels.data.length; i += 4) {
    const noise = (Math.random() - 0.5) * 20
    pixels.data[i] += noise
    pixels.data[i + 1] += noise
    pixels.data[i + 2] += noise
  }
  ctx.putImageData(pixels, 0, 0)
}

async function runVideo() {
  const sequences: Sequence[] = await (await fetch(`${DATA}/${set}/sequences.json`)).json()
  const out = []
  for (const seq of sequences) {
    const landmarker = await create('VIDEO')
    const smoother = new AngleSmoother(SMOOTHING_WINDOW, HOLD_FRAMES)
    const img = await loadImage(`${DATA}/coco-img/${seq.file}`)
    const canvas = document.createElement('canvas')
    canvas.width = img.width
    canvas.height = img.height
    const frames = []
    for (let i = 1; i <= seq.frames; i++) {
      shakyFrame(canvas, img, i)
      const result = landmarker.detectForVideo(canvas, (i * 1000) / seq.fps)
      const image = result.landmarks[0] as Point3D[] | undefined
      const world = result.worldLandmarks[0] as Point3D[] | undefined
      const reading = image && world ? armReadings(image, world, seq.side, img.width, img.height) : null
      const seen = reading !== null && reading.visibility >= MIN_VISIBILITY
      frames.push({ ...reading, shown: smoother.update(seen ? reading.angle2d : null) })
    }
    landmarker.close()
    log(`sequence ${seq.name} done`)
    out.push({ ...seq, frames })
  }
  return out
}

async function main() {
  // Give the dev server a moment: an early reload would cut off picture loading.
  await new Promise((r) => setTimeout(r, 1500))
  let body: unknown
  try {
    body = { model, delegate, data: mode === 'video' ? await runVideo() : await runImages() }
  } catch (e) {
    body = { error: String(e) }
  }
  await fetch(`http://127.0.0.1:5199/results/${name}`, { method: 'POST', body: JSON.stringify(body) })
  document.title = 'done'
}

main()
