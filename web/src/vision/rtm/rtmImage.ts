// Picture preparation and output decoding for RTMDet (person finder) and RTMPose / RTMW3D (joints).
// Settings come from each model's pipeline.json (mmdeploy export) and mmpose's codec configs.

export interface Box {
  x1: number
  y1: number
  x2: number
  y2: number
  score: number
}

/** Area of the picture sent to the joint model: center and size in source pixels. */
export interface Crop {
  cx: number
  cy: number
  w: number
  h: number
}

export interface Keypoint {
  x: number
  y: number
  score: number
}

export interface InputSize {
  width: number
  height: number
}

export const DET_SIZE = 320
const DET_MEAN_BGR = [103.53, 116.28, 123.675]
const DET_STD_BGR = [57.375, 57.12, 58.395]

const POSE_MEAN_RGB = [123.675, 116.28, 103.53]
const POSE_STD_RGB = [58.395, 57.12, 57.375]
const SIMCC_SPLIT = 2
const BOX_PADDING = 1.25

type AnyCanvas = HTMLCanvasElement | OffscreenCanvas

function context(canvas: AnyCanvas, w: number, h: number) {
  canvas.width = w
  canvas.height = h
  return canvas.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D
}

/** Splits RGBA pixels into 3 normalized planes, in the given channel order. */
function toPlanes(rgba: Uint8ClampedArray, order: [number, number, number], mean: number[], std: number[]) {
  const area = rgba.length / 4
  const out = new Float32Array(3 * area)
  for (let i = 0; i < area; i++) {
    for (let c = 0; c < 3; c++) {
      out[c * area + i] = (rgba[4 * i + order[c]] - mean[c]) / std[c]
    }
  }
  return out
}

/** Detector input: fit inside 320×320 keeping shape, grey padding, BGR order. */
export function detectorInput(source: CanvasImageSource, w: number, h: number, canvas: AnyCanvas) {
  const scale = Math.min(DET_SIZE / w, DET_SIZE / h)
  const ctx = context(canvas, DET_SIZE, DET_SIZE)
  ctx.fillStyle = 'rgb(114,114,114)'
  ctx.fillRect(0, 0, DET_SIZE, DET_SIZE)
  ctx.drawImage(source, 0, 0, Math.round(w * scale), Math.round(h * scale))
  const rgba = ctx.getImageData(0, 0, DET_SIZE, DET_SIZE).data
  return { data: toPlanes(rgba, [2, 1, 0], DET_MEAN_BGR, DET_STD_BGR), scale }
}

/** Best person box (boxes are in detector pixels; scale maps back to source pixels). */
export function bestPerson(dets: Float32Array, scale: number, minScore = 0.3): Box | null {
  let best: Box | null = null
  for (let i = 0; i + 4 < dets.length; i += 5) {
    const score = dets[i + 4]
    if (score < minScore || (best && score <= best.score)) continue
    best = { x1: dets[i] / scale, y1: dets[i + 1] / scale, x2: dets[i + 2] / scale, y2: dets[i + 3] / scale, score }
  }
  return best
}

/** Pads the box by 25% and widens or heightens it to the model's shape. */
export function cropFor(box: Box, size: InputSize): Crop {
  let w = (box.x2 - box.x1) * BOX_PADDING
  let h = (box.y2 - box.y1) * BOX_PADDING
  const aspect = size.width / size.height
  if (w > h * aspect) h = w / aspect
  else w = h * aspect
  return { cx: (box.x1 + box.x2) / 2, cy: (box.y1 + box.y2) / 2, w, h }
}

/** Joint-model input: the crop resized to the model size, RGB order. Outside the picture stays black. */
export function poseInput(source: CanvasImageSource, crop: Crop, size: InputSize, canvas: AnyCanvas) {
  const ctx = context(canvas, size.width, size.height)
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, size.width, size.height)
  ctx.drawImage(source, crop.cx - crop.w / 2, crop.cy - crop.h / 2, crop.w, crop.h, 0, 0, size.width, size.height)
  const rgba = ctx.getImageData(0, 0, size.width, size.height).data
  return toPlanes(rgba, [0, 1, 2], POSE_MEAN_RGB, POSE_STD_RGB)
}

/** A point in model-input pixels → source pixels. */
export const toSource = (x: number, y: number, crop: Crop, size: InputSize) => ({
  x: crop.cx - crop.w / 2 + (x / size.width) * crop.w,
  y: crop.cy - crop.h / 2 + (y / size.height) * crop.h,
})

function argmax(values: Float32Array, start: number, length: number): [number, number] {
  let best = start
  for (let i = start + 1; i < start + length; i++) if (values[i] > values[best]) best = i
  return [best - start, values[best]]
}

/** SimCC output → keypoints in source pixels. Score = the weaker of the x and y peaks. */
export function decodeSimcc(
  simccX: Float32Array,
  simccY: Float32Array,
  count: number,
  crop: Crop,
  size: InputSize,
): Keypoint[] {
  const lengthX = simccX.length / count
  const lengthY = simccY.length / count
  const points: Keypoint[] = []
  for (let k = 0; k < count; k++) {
    const [ix, vx] = argmax(simccX, k * lengthX, lengthX)
    const [iy, vy] = argmax(simccY, k * lengthY, lengthY)
    points.push({ ...toSource(ix / SIMCC_SPLIT, iy / SIMCC_SPLIT, crop, size), score: Math.min(vx, vy) })
  }
  return points
}
