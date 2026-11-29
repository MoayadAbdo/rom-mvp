// "Who gets measured?" test: in pictures with a main person and others, which person does each rule pick?
import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision'
import { MEDIAPIPE_URLS, WASM_PATH } from '../src/config'
import { overlap, TargetLock, type PersonBox } from '../src/features/body/TargetLock'
import type { Point3D } from '../src/geometry/types'
import { boxOf } from '../src/vision/MediapipeTracker'
import { createPersonFinder } from '../src/vision/rtm/createRtmPoseTracker'

const DATA = 'http://127.0.0.1:5199/data'

interface Item { file: string; width: number; height: number; target: number[]; others: number[][] }

const load = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error(src))
    img.src = src
  })

const norm = (b: number[], w: number, h: number): PersonBox => ({ x1: b[0] / w, y1: b[1] / h, x2: b[2] / w, y2: b[3] / h })

/** Which labeled person a picked box belongs to: 'target', 'other' or 'none'. */
function whom(picked: PersonBox | null, target: PersonBox, others: PersonBox[]) {
  if (!picked) return 'none'
  const t = overlap(picked, target)
  const o = Math.max(0, ...others.map((b) => overlap(picked, b)))
  return t >= o && t > 0.1 ? 'target' : o > 0.1 ? 'other' : 'none'
}

export async function runPeople(set: string) {
  const manifest: Item[] = await (await fetch(`${DATA}/${set}/manifest.json`)).json()
  const finder = await createPersonFinder(`${DATA}/rtm/rtmdet/end2end.onnx`)
  const fileset = await FilesetResolver.forVisionTasks(WASM_PATH)
  const mp = (numPoses: number) =>
    PoseLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: MEDIAPIPE_URLS['mediapipe-heavy'], delegate: 'GPU' },
      runningMode: 'IMAGE',
      numPoses,
    })
  const [mpOne, mpThree] = [await mp(1), await mp(3)]
  const canvas = document.createElement('canvas')
  const rows = []

  for (const item of manifest) {
    const img = await load(`${DATA}/${set}/${item.file}`)
    canvas.width = img.width
    canvas.height = img.height
    canvas.getContext('2d')!.drawImage(img, 0, 0)
    const w = img.width
    const h = img.height
    const target = norm(item.target, w, h)
    const others = item.others.map((b) => norm(b, w, h))

    const boxes = (await finder.findAll(canvas, w, h)).map((b) => ({ ...norm([b.x1, b.y1, b.x2, b.y2], w, h), score: b.score }))
    const byScore = boxes.reduce<(typeof boxes)[number] | null>((a, b) => (a && a.score >= b.score ? a : b), null)
    const locked = boxes[new TargetLock().choose(boxes)] ?? null

    const one = mpOne.detect(canvas).landmarks.map((l) => boxOf(l as Point3D[]))
    const three = mpThree.detect(canvas).landmarks.map((l) => boxOf(l as Point3D[]))

    rows.push({
      file: item.file,
      found: boxes.length,
      rtmScore: whom(byScore, target, others),
      rtmLock: whom(locked, target, others),
      mpOne: whom(one[0] ?? null, target, others),
      mpLock: whom(three[new TargetLock().choose(three)] ?? null, target, others),
    })
  }
  finder.dispose()
  mpOne.close()
  mpThree.close()
  return rows
}
