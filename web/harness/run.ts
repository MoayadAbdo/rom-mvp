// Test page: runs a pose source plus the app's own angle, smoothing and view-check code
// on labeled pictures and shaky "videos" made from them.
// Query: ?mode=images|video&source=mp|rtm-m|rtm-l&model=heavy|full&delegate=CPU|GPU
//        &mirror=1&handwrist=1&name=<result>&set=<folder>
import { MIN_VISIBILITY } from '../src/config'
import { armPoints, armVisibility, elbowFlexion2D, elbowFlexion3D, type Side } from '../src/features/elbow/elbowAngle'
import { nearSide } from '../src/features/body/nearSide'
import { shoulderRatio } from '../src/features/body/view'
import { shoulderPoints, shoulderRaise2D } from '../src/features/shoulder/shoulderAngle'
import type { Point3D } from '../src/geometry/types'
import { AngleSmoother } from '../src/smoothing/AngleSmoother'
import { runClips } from './clips'
import { runPeople } from './people'
import { mediapipe, mirrorAveraged, rtm, rtmw3d, withHandWrist, type Source } from './sources'

const DATA = 'http://127.0.0.1:5199/data'
const q = new URLSearchParams(location.search)
const mode = q.get('mode') ?? 'images'
const sourceName = q.get('source') ?? 'mp'
const model = (q.get('model') ?? 'heavy') as 'heavy' | 'full'
const delegate = (q.get('delegate') ?? 'GPU') as 'CPU' | 'GPU'
const mirror = q.get('mirror') === '1'
const handWrist = q.get('handwrist') === '1'
const name = q.get('name') ?? 'result'
const set = q.get('set') ?? 'coco-img'
const ortDevice = (q.get('ortdevice') ?? 'gpu') as 'gpu' | 'cpu'
const joint = q.get('joint') === 'shoulder' ? 'shoulder' : 'elbow'
const label = `${sourceName === 'mp' ? `mediapipe-${model}` : `${sourceName}-${ortDevice}`}${mirror ? '+mirror' : ''}${handWrist ? '+handwrist' : ''}`
const log = (msg: string) => console.log(`[harness] ${msg}`)

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error(`image failed: ${src}`))
    img.src = src
  })

async function makeSource(runningMode: 'IMAGE' | 'VIDEO'): Promise<Source> {
  const one = () => {
    if (sourceName === 'mp') return mediapipe(model, runningMode, delegate)
    if (sourceName === 'rtmw3d') return rtmw3d(ortDevice)
    return rtm(sourceName === 'rtm-l' ? 'l' : 'm', ortDevice)
  }
  let source = mirror ? mirrorAveraged(await one(), await one()) : await one()
  if (handWrist) source = await withHandWrist(source, runningMode, delegate)
  return source
}

function armReadings(image: Point3D[], world: Point3D[] | undefined, side: Side, w: number, h: number) {
  const points = joint === 'shoulder' ? shoulderPoints(image, side) : armPoints(image, side)
  const middle = points[1]
  return {
    angle2d: joint === 'shoulder' ? shoulderRaise2D(image, side, w / h) : elbowFlexion2D(image, side, w / h),
    angle3d: world && joint === 'elbow' ? elbowFlexion3D(world, side) : null,
    visibility: joint === 'shoulder' ? Math.min(...points.map((p) => p.visibility)) : armVisibility(image, side),
    shoulderRatio: shoulderRatio(image, w / h),
    nearSide: nearSide(image, w / h),
    jointPx: [middle.x * w, middle.y * h],
  }
}

function drawTo(canvas: HTMLCanvasElement, img: HTMLImageElement) {
  canvas.width = img.width
  canvas.height = img.height
  canvas.getContext('2d')!.drawImage(img, 0, 0)
}

interface Arm { side: Side; label: number; points: number[][] }
interface Item { file: string; arms: Arm[] }

async function runImages() {
  const manifest: Item[] = await (await fetch(`${DATA}/${set}/manifest.json`)).json()
  const source = await makeSource('IMAGE')
  const canvas = document.createElement('canvas')
  const rows = []
  for (const item of manifest) {
    drawTo(canvas, await loadImage(`${DATA}/${set}/${item.file}`))
    const t0 = performance.now()
    const reading = await source.detect(canvas, 0)
    const ms = performance.now() - t0
    for (const arm of item.arms) {
      const row: Record<string, unknown> = { file: item.file, side: arm.side, label: arm.label, ms, points: arm.points }
      if (reading) {
        const other: Side = arm.side === 'left' ? 'right' : 'left'
        Object.assign(row, armReadings(reading.image, reading.world, arm.side, canvas.width, canvas.height))
        row.swapped = armReadings(reading.image, reading.world, other, canvas.width, canvas.height)
      }
      rows.push(row)
    }
  }
  source.close()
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
  ctx.setTransform(1, 0, 0, 1, 0, 0)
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
    const source = await makeSource('VIDEO')
    const smoother = new AngleSmoother()
    const img = await loadImage(`${DATA}/coco-img/${seq.file}`)
    const canvas = document.createElement('canvas')
    canvas.width = img.width
    canvas.height = img.height
    const frames = []
    for (let i = 1; i <= seq.frames; i++) {
      shakyFrame(canvas, img, i)
      const t0 = performance.now()
      const r = await source.detect(canvas, (i * 1000) / seq.fps)
      const ms = performance.now() - t0
      const reading = r ? armReadings(r.image, r.world, seq.side, img.width, img.height) : null
      const seen = reading !== null && reading.visibility >= MIN_VISIBILITY
      frames.push({ ...reading, ms, shown: smoother.update(seen ? reading.angle2d : null, (i * 1000) / seq.fps) })
    }
    source.close()
    log(`sequence ${seq.name} done`)
    out.push({ ...seq, frames })
  }
  return out
}

async function main() {
  await new Promise((r) => setTimeout(r, 1500))
  let body: unknown
  try {
    const data =
      mode === 'video' ? await runVideo()
      : mode === 'people' ? await runPeople(set)
      : mode === 'clips' ? await runClips(set, () => makeSource('VIDEO'))
      : await runImages()
    body = { model: label, delegate, data }
  } catch (e) {
    body = { error: String(e), stack: e instanceof Error ? e.stack : undefined }
  }
  await fetch(`http://127.0.0.1:5199/results/${name}`, { method: 'POST', body: JSON.stringify(body) })
  document.title = 'done'
}

main()
