// Pose "sources" the harness can compare. Each takes a canvas and returns MediaPipe-layout points.
import { FilesetResolver, HandLandmarker, PoseLandmarker } from '@mediapipe/tasks-vision'
import { MEDIAPIPE_URLS, WASM_PATH } from '../src/config'

type ModelName = 'heavy' | 'full'
import type { Point3D } from '../src/geometry/types'
import { createRtmPoseTracker, createRtmw3dTracker, type Device } from '../src/vision/rtm/createRtmPoseTracker'

export interface Reading {
  image: Point3D[]
  world?: Point3D[]
}

export interface Source {
  detect(canvas: HTMLCanvasElement, timestampMs: number): Promise<Reading | null>
  close(): void
}

type Mode = 'IMAGE' | 'VIDEO'
const DATA = 'http://127.0.0.1:5199/data'
const HAND_MODEL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'

let fileset: Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>> | null = null
const vision = async () => (fileset ??= await FilesetResolver.forVisionTasks(WASM_PATH))

export async function mediapipe(model: ModelName, mode: Mode, delegate: 'CPU' | 'GPU'): Promise<Source> {
  const landmarker = await PoseLandmarker.createFromOptions(await vision(), {
    baseOptions: { modelAssetPath: MEDIAPIPE_URLS[`mediapipe-${model}`], delegate },
    runningMode: mode,
    numPoses: 1,
  })
  return {
    async detect(canvas, ts) {
      const r = mode === 'VIDEO' ? landmarker.detectForVideo(canvas, ts) : landmarker.detect(canvas)
      const image = r.landmarks[0] as Point3D[] | undefined
      const world = r.worldLandmarks[0] as Point3D[] | undefined
      return image && world ? { image, world } : null
    },
    close: () => landmarker.close(),
  }
}

/** RTMPose body: 'm' or 'l' at 256×192, 'm384' or 'l384' at 384×288. */
export async function rtm(variant: string, device: Device): Promise<Source> {
  const size = variant.endsWith('384') ? { width: 288, height: 384 } : undefined
  const tracker = await createRtmPoseTracker(`${DATA}/rtm/rtmdet/end2end.onnx`, `${DATA}/rtm/rtmpose-${variant}/end2end.onnx`, device, undefined, size)
  return {
    async detect(canvas) {
      const { image } = await tracker.track(canvas, canvas.width, canvas.height)
      return image ? { image } : null
    },
    close: () => tracker.dispose(),
  }
}

export async function rtmw3d(device: Device): Promise<Source> {
  const tracker = await createRtmw3dTracker(`${DATA}/rtm/rtmdet/end2end.onnx`, `${DATA}/rtmw3d/rtmw3d-l-fp32.onnx`, device)
  return {
    detect: (canvas) => tracker.track(canvas, canvas.width, canvas.height),
    close: () => tracker.dispose(),
  }
}

// Left/right pairs in the MediaPipe layout.
const PAIRS = [[1, 4], [2, 5], [3, 6], [7, 8], [9, 10], [11, 12], [13, 14], [15, 16], [17, 18], [19, 20], [21, 22], [23, 24], [25, 26], [27, 28], [29, 30], [31, 32]]

function unmirror(points: Point3D[], flipX: (x: number) => number): Point3D[] {
  const out = points.map((p) => ({ ...p, x: flipX(p.x) }))
  for (const [a, b] of PAIRS) [out[a], out[b]] = [out[b], out[a]]
  return out
}

const average = (a: Point3D[], b: Point3D[]) =>
  a.map((p, i) => ({
    x: (p.x + b[i].x) / 2,
    y: (p.y + b[i].y) / 2,
    z: (p.z + b[i].z) / 2,
    visibility: Math.min(p.visibility, b[i].visibility),
  }))

/** Runs a second copy on the mirrored picture and averages the two answers. */
export function mirrorAveraged(normal: Source, mirroredCopy: Source): Source {
  const flipped = document.createElement('canvas')
  return {
    async detect(canvas, ts) {
      flipped.width = canvas.width
      flipped.height = canvas.height
      const ctx = flipped.getContext('2d')!
      ctx.setTransform(-1, 0, 0, 1, canvas.width, 0)
      ctx.drawImage(canvas, 0, 0)
      const [a, b] = [await normal.detect(canvas, ts), await mirroredCopy.detect(flipped, ts)]
      if (!a || !b) return a
      return {
        image: average(a.image, unmirror(b.image, (x) => 1 - x)),
        world: a.world && b.world ? average(a.world, unmirror(b.world, (x) => -x)) : a.world,
      }
    },
    close: () => {
      normal.close()
      mirroredCopy.close()
    },
  }
}

/** Swaps the pose wrist for the hand model's wrist when a hand is found next to it. */
export async function withHandWrist(base: Source, mode: Mode, delegate: 'CPU' | 'GPU'): Promise<Source> {
  const hands = await HandLandmarker.createFromOptions(await vision(), {
    baseOptions: { modelAssetPath: HAND_MODEL, delegate },
    runningMode: mode,
    numHands: 2,
  })
  return {
    async detect(canvas, ts) {
      const reading = await base.detect(canvas, ts)
      if (!reading) return null
      const r = mode === 'VIDEO' ? hands.detectForVideo(canvas, ts) : hands.detect(canvas)
      const wrists = r.landmarks.map((hand) => hand[0])
      const aspect = canvas.width / canvas.height
      const dist = (p: Point3D, q: { x: number; y: number }) => Math.hypot((p.x - q.x) * aspect, p.y - q.y)
      const image = [...reading.image]
      for (const [elbow, wrist] of [[13, 15], [14, 16]]) {
        const forearm = dist(image[elbow], image[wrist])
        const near = wrists
          .map((w) => ({ w, d: dist(image[wrist], w) }))
          .sort((a, b) => a.d - b.d)[0]
        if (near && near.d < 0.5 * forearm) image[wrist] = { ...image[wrist], x: near.w.x, y: near.w.y }
      }
      return { ...reading, image }
    },
    close: () => {
      base.close()
      hands.close()
    },
  }
}
