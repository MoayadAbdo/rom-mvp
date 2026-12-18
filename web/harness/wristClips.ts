// Still-hand clips for the wrist: each picture becomes a shaky 30 fps video; the body model finds
// the arm, the hand model the hand in a box from it (as the app does), every frame.
import { handBox } from '../src/features/wrist/handBox'
import type { HandModel } from '../src/vision/hand/HandModel'
import { shakyFrame } from './shaky'
import type { Source } from './sources'

const DATA = 'http://127.0.0.1:5199/data'
const ARM = { left: { elbow: 13, wrist: 15 }, right: { elbow: 14, wrist: 16 } }

interface Clip { name: string; file: string; dir: string; side: 'left' | 'right'; frames: number; fps: number }

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error(`image failed: ${src}`))
    img.src = src
  })

export async function runWristClips(set: string, makeBody: () => Promise<Source>, makeHand: () => Promise<HandModel>) {
  const clips: Clip[] = await (await fetch(`${DATA}/${set}/sequences.json`)).json()
  const hand = await makeHand()
  const out = []
  for (const clip of clips) {
    const body = await makeBody()
    const img = await loadImage(`${DATA}/${clip.dir}/${clip.file}`)
    const canvas = document.createElement('canvas')
    canvas.width = img.width
    canvas.height = img.height
    const frames = []
    for (let i = 1; i <= clip.frames; i++) {
      shakyFrame(canvas, img, i)
      const t = (i * 1000) / clip.fps
      const r = await body.detect(canvas, t)
      const found = r?.image.map((p) => [p.x * canvas.width, p.y * canvas.height, p.visibility])
      let foundHand = null
      if (found) {
        const a = ARM[clip.side]
        const box = handBox({ x: found[a.elbow][0], y: found[a.elbow][1] }, { x: found[a.wrist][0], y: found[a.wrist][1] })
        foundHand = (await hand.find(canvas, box, t))?.points.map((p) => [p.x, p.y, p.score]) ?? null
      }
      frames.push({ found, foundHand })
    }
    body.close()
    out.push({ ...clip, width: canvas.width, height: canvas.height, frames })
  }
  hand.dispose()
  return out
}
