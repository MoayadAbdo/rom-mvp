// MediaPipe Hand Landmarker's 3D points on hand-only pictures (FreiHAND): the picture points with
// their depth guess (z) and the "world" points in metres, to test reading finger bends in 3D.
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision'
import { WASM_PATH } from '../src/config'

const DATA = 'http://127.0.0.1:5199/data'

interface Item { file: string; uv: number[][]; xyz: number[][] }

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error(`image failed: ${src}`))
    img.src = src
  })

/**
 * How far to turn a picture so an upright hand lies sideways and a sideways one stands up
 * (0 for a hand pointing down): the same hand, the same view, only which way it points changes.
 */
function turnFor(uv: number[][]) {
  const a = (Math.atan2(uv[9][0] - uv[0][0], -(uv[9][1] - uv[0][1])) * 180) / Math.PI
  return Math.abs(a) < 45 ? 90 : Math.abs(a) < 135 ? (a > 0 ? -90 : 90) : 0
}

function turned(img: HTMLImageElement, degrees: number) {
  const canvas = document.createElement('canvas')
  const across = degrees !== 0
  canvas.width = across ? img.height : img.width
  canvas.height = across ? img.width : img.height
  const ctx = canvas.getContext('2d')!
  ctx.translate(canvas.width / 2, canvas.height / 2)
  ctx.rotate((degrees * Math.PI) / 180)
  ctx.drawImage(img, -img.width / 2, -img.height / 2)
  return canvas
}

export async function runHandCrops3d(set: string, turn = false) {
  const manifest: Item[] = await (await fetch(`${DATA}/${set}/manifest.json`)).json()
  const vision = await FilesetResolver.forVisionTasks(WASM_PATH)
  const landmarker = await HandLandmarker.createFromOptions(vision, {
    baseOptions: { modelAssetPath: `${DATA}/mediapipe/hand_landmarker.task`, delegate: 'GPU' },
    runningMode: 'IMAGE',
    numHands: 1,
  })
  const rows = []
  for (const item of manifest) {
    const img = await loadImage(`${DATA}/${set}/${item.file}`)
    const degrees = turn ? turnFor(item.uv) : 0
    const r = landmarker.detect(turn ? turned(img, degrees) : img)
    rows.push({
      ...item,
      turned: degrees,
      handedness: r.handedness[0]?.[0]?.categoryName ?? null,
      // picture points: x, y in pixels, z (depth guess) on the same scale as x
      mpPicture: r.landmarks[0]?.map((p) => [p.x * img.width, p.y * img.height, p.z * img.width]) ?? null,
      mpWorld: r.worldLandmarks[0]?.map((p) => [p.x, p.y, p.z]) ?? null,
    })
  }
  landmarker.close()
  return rows
}
