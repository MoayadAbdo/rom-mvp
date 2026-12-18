// Wrist test: the body model finds the elbow and wrist, a box around the hand is made from
// them (as the app will), and a hand model finds the hand's 21 points in that box.
// ?roi=label makes the box from the labeled elbow and wrist instead; ?roi=handbox uses the labeled hand box;
// ?roi=endon uses the forearm-rotation box (shoulder and wrist, forearm pointing at the camera).
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision'
import { WASM_PATH } from '../src/config'
import { endOnHandBox, handBox } from '../src/features/wrist/handBox'
import type { HandModel } from '../src/vision/hand/HandModel'
import { MediapipeHandModel } from '../src/vision/hand/MediapipeHandModel'
import { createRtmHandFinder, createRtmHandModel } from '../src/vision/hand/RtmHandModel'
import { nearest } from '../src/vision/hand/WithHand'
import type { HandFinder } from '../src/vision/hand/HandModel'
import type { Device } from '../src/vision/rtm/onnx'
import type { Source } from './sources'

const DATA = 'http://127.0.0.1:5199/data'
const ARM = {
  left: { shoulder: 11, elbow: 13, wrist: 15, cocoShoulder: 5, cocoElbow: 7, cocoWrist: 9 },
  right: { shoulder: 12, elbow: 14, wrist: 16, cocoShoulder: 6, cocoElbow: 8, cocoWrist: 10 },
}

interface Arm { side: 'left' | 'right'; keypoints: number[]; handBox: number[] }
interface Item { file: string; crop: number[]; arms: Arm[] }

export async function handModel(name: string, device: Device): Promise<HandModel> {
  if (name === 'rtm') return createRtmHandModel(`${DATA}/rtm/rtmpose-hand/end2end.onnx`, device)
  const vision = await FilesetResolver.forVisionTasks(WASM_PATH)
  const landmarker = await HandLandmarker.createFromOptions(vision, {
    baseOptions: { modelAssetPath: `${DATA}/mediapipe/hand_landmarker.task`, delegate: 'GPU' },
    runningMode: 'IMAGE',
    numHands: 2,
  })
  return new MediapipeHandModel(landmarker, false)
}

/** RTMPose's hand finder, from the app's own model folder. */
export const handFinder = (device: Device) => createRtmHandFinder('/models/rtmdet-hand.onnx', device)

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error(`image failed: ${src}`))
    img.src = src
  })

/** roi: 'model' = box from the body model's arm (as the app), 'label' = from the labeled arm, 'handbox' = the labeled hand box, 'endon' = end-on box from the model's shoulder and wrist, 'finder' = the hand finder's hand nearest the model's wrist (else the arm box), as the app now does. */
export async function runHands(set: string, body: Source, hand: HandModel, roi: string, finder?: HandFinder) {
  const manifest: Item[] = await (await fetch(`${DATA}/${set}/manifest.json`)).json()
  const canvas = document.createElement('canvas')
  const rows = []
  for (const item of manifest) {
    const img = await loadImage(`${DATA}/${set}/${item.file}`)
    const [x, y, w, h] = item.crop
    canvas.width = w
    canvas.height = h
    canvas.getContext('2d')!.drawImage(img, x, y, w, h, 0, 0, w, h)
    const reading = await body.detect(canvas, 0)
    const found = reading?.image.map((p) => [p.x * w, p.y * h, p.visibility])
    for (const arm of item.arms) {
      const a = ARM[arm.side]
      const fromLabels = (i: number) => ({ x: arm.keypoints[3 * i] - x, y: arm.keypoints[3 * i + 1] - y })
      const fromModel = (i: number) => ({ x: found![i][0], y: found![i][1] })
      const row: Record<string, unknown> = { ...arm, file: item.file, crop: item.crop, found }
      if (!['model', 'endon', 'finder'].includes(roi) || found) {
        const [bx, by, bw, bh] = arm.handBox
        const box =
          roi === 'handbox' ? { x1: bx - x, y1: by - y, x2: bx - x + bw, y2: by - y + bh, score: 1 }
          : roi === 'label' ? handBox(fromLabels(a.cocoElbow), fromLabels(a.cocoWrist))
          : roi === 'endon' ? endOnHandBox(fromModel(a.shoulder), fromModel(a.wrist))
          : handBox(fromModel(a.elbow), fromModel(a.wrist))
        let chosen = box
        if (roi === 'finder' && finder) {
          const wrist = fromModel(a.wrist)
          const near = nearest(await finder.findAll(canvas, w, h), wrist, Math.hypot(wrist.x - fromModel(a.elbow).x, wrist.y - fromModel(a.elbow).y))
          row.finderHit = near !== null
          chosen = near ?? box
        }
        const t0 = performance.now()
        let points = (await hand.find(canvas, chosen))?.points ?? null
        // as the app: if the found hand isn't on this arm (its wrist far from the arm's), use the arm box
        if (roi === 'finder' && chosen !== box && points) {
          const wrist = fromModel(a.wrist)
          const forearm = Math.hypot(wrist.x - fromModel(a.elbow).x, wrist.y - fromModel(a.elbow).y)
          if (Math.hypot(points[0].x - wrist.x, points[0].y - wrist.y) > 0.5 * forearm) points = (await hand.find(canvas, box))?.points ?? null
        }
        row.handMs = performance.now() - t0
        row.foundHand = points?.map((p) => [p.x, p.y, p.score]) ?? null
      }
      rows.push(row)
    }
  }
  body.close()
  hand.dispose()
  finder?.dispose()
  return rows
}
