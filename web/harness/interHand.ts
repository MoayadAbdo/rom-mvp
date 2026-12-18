// The hand test's reading on labeled multi-camera pictures (InterHand2.6M): the hand model's points,
// then the app's own readStep for every hand-test step, so the scoring tool can match each picture
// to the steps whose pose and view it shows.
// Query: mode=interhand&set=interhand&manifest=manifest-test.json&engine=mp|rtm&scale=1&from=0&to=999999
//        &video=1 (MediaPipe video mode, the manifest's pictures in order as one clip per camera)
import { FilesetResolver, HandLandmarker, type HandLandmarkerResult } from '@mediapipe/tasks-vision'
import { WASM_PATH } from '../src/config'
import { HAND_STEPS } from '../src/features/handtest/handSteps'
import { readStep } from '../src/features/handtest/readStep'
import type { Side } from '../src/features/body/side'
import { HAND_MIN_SCORE } from '../src/features/wrist/handIndex'
import type { Point3D } from '../src/geometry/types'
import { MIN_VISIBILITY } from '../src/thresholds'
import { cropFor, type Box, type InputSize } from '../src/vision/rtm/rtmImage'
import { nearest } from '../src/vision/hand/WithHand'
import { handFinder, handModel } from './hands'

const DATA = 'http://127.0.0.1:5199/data'
const BODY_POINTS = 33
const CROP: InputSize = { width: 256, height: 256 }

interface Item { file: string; split?: string; seed?: { file: string; uv: number[][]; gap: number }; side: Side; capture: string; seq: string; frame: number; cam: string; uv: number[][] }
interface Found { pts: { x: number; y: number; score: number }[]; world?: number[][]; handedness?: string; sure?: number }

const loadOnce = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error(`image failed: ${src}`))
    img.src = src
  })

/** The local picture server sometimes drops a request under load: try again a few times. */
async function loadImage(src: string): Promise<HTMLImageElement> {
  for (let i = 0; ; i++) {
    try {
      return await loadOnce(src)
    } catch (e) {
      if (i >= 4) throw e
      await new Promise((r) => setTimeout(r, 500 * (i + 1)))
    }
  }
}

const unseen = (): Point3D => ({ x: 0, y: 0, z: 0, visibility: 0 })

/** The app's picture-point list: 33 unseen body points, then the hand's 21, scores rescaled as WithHand does. */
const appImage = (hand: Found['pts'], w: number, h: number): Point3D[] => [
  ...Array.from({ length: BODY_POINTS }, unseen),
  ...hand.map((p) => ({ x: p.x / w, y: p.y / h, z: 0, visibility: Math.min(1, (p.score / HAND_MIN_SCORE) * MIN_VISIBILITY) })),
]

const boxOf = (pts: { x: number; y: number }[]): Box => {
  const xs = pts.map((p) => p.x)
  const ys = pts.map((p) => p.y)
  return { x1: Math.min(...xs), y1: Math.min(...ys), x2: Math.max(...xs), y2: Math.max(...ys), score: 1 }
}
const area = (b: Box) => (b.x2 - b.x1) * (b.y2 - b.y1)

/** The found hand that is the labeled one (wrist and middle knuckle near the labels), and whether the app would have picked it (the biggest). */
function labeled(hands: Found[], uv: number[][], scale: number) {
  const reach = 0.5 * Math.hypot(uv[9][0] - uv[0][0], uv[9][1] - uv[0][1]) * scale
  const off = (f: Found) => (Math.hypot(f.pts[0].x - uv[0][0] * scale, f.pts[0].y - uv[0][1] * scale) + Math.hypot(f.pts[9].x - uv[9][0] * scale, f.pts[9].y - uv[9][1] * scale)) / 2
  const ranked = hands.map((f) => ({ f, d: off(f) })).sort((a, b) => a.d - b.d)
  if (!ranked.length || ranked[0].d > reach) return { hand: null, appPick: false }
  const biggest = hands.reduce((a, b) => (area(boxOf(b.pts)) > area(boxOf(a.pts)) ? b : a))
  return { hand: ranked[0].f, appPick: biggest === ranked[0].f }
}

export async function runInterHand(q: URLSearchParams) {
  const set = q.get('set') ?? 'interhand'
  const engine = q.get('engine') ?? 'mp'
  const scale = Number(q.get('scale') ?? 1)
  // &follow=1: follow the hand from a seed frame (video mode), see below.
  const follow = q.get('follow') === '1'
  const video = q.get('video') === '1' || follow
  const manifest: Item[] = (await (await fetch(`${DATA}/${set}/${q.get('manifest') ?? 'manifest-test.json'}`)).json()).slice(Number(q.get('from') ?? 0), Number(q.get('to') ?? 1e9))
  let landmarker: HandLandmarker | null = null
  const makeLandmarker = async () =>
    HandLandmarker.createFromOptions(await FilesetResolver.forVisionTasks(WASM_PATH), {
      baseOptions: { modelAssetPath: `${DATA}/mediapipe/hand_landmarker.task`, delegate: (q.get('delegate') ?? 'GPU') as 'GPU' | 'CPU' },
      runningMode: video ? 'VIDEO' : 'IMAGE',
      numHands: 2,
      ...(q.get('detect') ? { minHandDetectionConfidence: Number(q.get('detect')), minHandPresenceConfidence: Number(q.get('detect')) } : {}),
    })
  const boxFrom = q.get('box') ?? 'finder'
  const needFinder = engine !== 'mp' && boxFrom === 'finder'
  const finder = needFinder ? await handFinder('gpu') : null
  const rtm = engine === 'rtm' ? await handModel('rtm', 'gpu') : null
  if (!rtm) landmarker = await makeLandmarker()
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')!
  const cropCanvas = document.createElement('canvas')
  cropCanvas.width = CROP.width
  cropCanvas.height = CROP.height
  const cropCtx = cropCanvas.getContext('2d')!
  const blackFrame = document.createElement('canvas')
  blackFrame.width = CROP.width
  blackFrame.height = CROP.height
  blackFrame.getContext('2d')!.fillRect(0, 0, CROP.width, CROP.height)
  const fromResult = (r: HandLandmarkerResult, toX: (x: number) => number, toY: (y: number) => number): Found[] =>
    r.landmarks.map((hand, i) => {
      const sure = r.handedness[i]?.[0]?.score ?? 1
      return {
        pts: hand.map((p) => ({ x: toX(p.x), y: toY(p.y), score: sure })),
        world: r.worldLandmarks[i]?.map((p) => [p.x, p.y, p.z]),
        handedness: r.handedness[i]?.[0]?.categoryName,
        sure,
      }
    })
  const rows = []
  let clip = ''
  let t = 0
  for (const item of manifest) {
    const img = await loadImage(`${DATA}/${set}/${item.file}`)
    canvas.width = Math.round(img.width * scale)
    canvas.height = Math.round(img.height * scale)
    // &light=1.8: brighten the dome's dark pictures (a test of whether darkness is why hands are missed).
    ctx.filter = q.get('light') ? `brightness(${q.get('light')})` : 'none'
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    ctx.filter = 'none'
    const w = canvas.width
    const h = canvas.height
    let hands: Found[] = []
    let box: Box | null = null
    if (engine !== 'mp') {
      const labelBox = boxOf(item.uv.map(([x, y]) => ({ x: x * scale, y: y * scale })))
      if (finder) {
        const centre = { x: (labelBox.x1 + labelBox.x2) / 2, y: (labelBox.y1 + labelBox.y2) / 2 }
        box = nearest(await finder.findAll(canvas, w, h), centre, Math.max(labelBox.x2 - labelBox.x1, labelBox.y2 - labelBox.y1))
      } else box = labelBox
    }
    const id = `${item.split}/${item.capture}/${item.seq}/${item.cam}`
    let seedFound = -1
    if (landmarker && video && !follow && id !== clip) {
      // A new camera's clip: black frames drop the hand followed so far, as a new recording would
      // start (making a new landmarker per clip took too long for thousands of clips).
      for (let i = 0; i < 2; i++) {
        t += 33
        landmarker.detectForVideo(blackFrame, t)
      }
      clip = id
    }
    t += 33
    const run = (frame: HTMLCanvasElement): HandLandmarkerResult => (video ? landmarker!.detectForVideo(frame, t) : landmarker!.detect(frame))
    if (engine === 'mp' && landmarker) {
      hands = fromResult(run(canvas), (x) => x * w, (y) => y * h)
    } else if (engine === 'mpcrop' && landmarker && box) {
      // MediaPipe on the area around the hand only (as MediapipeHandModel does), so the hand fills its input.
      // &pad=2: a square pad × the box's longer side around it (the hand framed as in a close-up), else the RTMPose crop.
      const pad = Number(q.get('pad') ?? 0)
      const side = pad * Math.max(box.x2 - box.x1, box.y2 - box.y1)
      const crop = pad ? { cx: (box.x1 + box.x2) / 2, cy: (box.y1 + box.y2) / 2, w: side, h: side } : cropFor(box, CROP)
      cropCtx.fillStyle = '#000'
      cropCtx.fillRect(0, 0, CROP.width, CROP.height)
      cropCtx.drawImage(canvas, crop.cx - crop.w / 2, crop.cy - crop.h / 2, crop.w, crop.h, 0, 0, CROP.width, CROP.height)
      let r = run(cropCanvas)
      if (follow && item.seed) {
        // As the app's video mode: the hand already followed from a "previous frame" (the same moment
        // from the nearest camera where it was found, turned and sized onto this hand), then this
        // picture three times so the follow settles on it. Black frames first drop the last hand.
        const toCrop = ([x, y]: number[]) => [((x * scale - (crop.cx - crop.w / 2)) * CROP.width) / crop.w, ((y * scale - (crop.cy - crop.h / 2)) * CROP.height) / crop.h]
        const seedImg = await loadImage(`${DATA}/${set}/${item.seed.file}`)
        const [s0, s9] = [item.seed.uv[0], item.seed.uv[9]]
        const [t0, t9] = [toCrop(item.uv[0]), toCrop(item.uv[9])]
        const k = Math.hypot(t9[0] - t0[0], t9[1] - t0[1]) / Math.hypot(s9[0] - s0[0], s9[1] - s0[1])
        const turn = Math.atan2(t9[1] - t0[1], t9[0] - t0[0]) - Math.atan2(s9[1] - s0[1], s9[0] - s0[0])
        const [a, b] = [k * Math.cos(turn), k * Math.sin(turn)]
        const seedFrame = document.createElement('canvas')
        seedFrame.width = CROP.width
        seedFrame.height = CROP.height
        const sc = seedFrame.getContext('2d')!
        sc.fillStyle = '#000'
        sc.fillRect(0, 0, CROP.width, CROP.height)
        sc.setTransform(a, b, -b, a, t0[0] - (a * s0[0] - b * s0[1]), t0[1] - (b * s0[0] + a * s0[1]))
        sc.drawImage(seedImg, 0, 0)
        const black = document.createElement('canvas')
        black.width = CROP.width
        black.height = CROP.height
        black.getContext('2d')!.fillRect(0, 0, CROP.width, CROP.height)
        for (const frame of [black, black, seedFrame]) {
          t += 33
          const seen = landmarker.detectForVideo(frame, t)
          if (frame === seedFrame) seedFound = seen.landmarks.length
        }
        for (let i = 0; i < 3; i++) {
          t += 33
          r = landmarker.detectForVideo(cropCanvas, t)
        }
      }
      hands = fromResult(r, (x) => crop.cx - crop.w / 2 + x * crop.w, (y) => crop.cy - crop.h / 2 + y * crop.h)
    } else if (rtm && box) {
      const pts = (await rtm.find(canvas, box))?.points
      hands = pts ? [{ pts }] : []
    }
    const { hand, appPick } = labeled(hands, item.uv, scale)
    const row: Record<string, unknown> = { box, file: item.file, split: item.split, side: item.side, capture: item.capture, seq: item.seq, frame: item.frame, cam: item.cam, w, h, found: hands.length, appPick, seedFound, seedGap: item.seed?.gap }
    if (hand) {
      const image = appImage(hand.pts, w, h)
      row.pts = hand.pts.map((p) => [+(p.x / scale).toFixed(2), +(p.y / scale).toFixed(2), +p.score.toFixed(3)])
      if (hand.world) row.world = hand.world.map((p) => p.map((v) => +v.toFixed(5)))
      row.handedness = hand.handedness
      row.steps = Object.fromEntries(HAND_STEPS.map((step) => {
        const f = readStep(step, image, item.side, w / h)
        return [step.id, { ok: f.ok, fix: f.fix, angles: Object.fromEntries(Object.entries(f.angles).map(([k, v]) => [k, +(v as number).toFixed(2)])), ...(f.thumbBones ? { thumbBones: f.thumbBones.map((b) => +b.toFixed(3)) } : {}) }]
      }))
    }
    rows.push(row)
  }
  landmarker?.close()
  rtm?.dispose()
  finder?.dispose()
  return rows
}
