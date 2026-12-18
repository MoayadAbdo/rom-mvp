// Still-hand clips without a body (FreiHAND pictures): each picture becomes a shaky 30 fps video and
// the hand model follows the hand from frame to frame, as the app does end-on (box around last
// frame's hand, kept while the knuckles are sure; the picture's own area when lost). Each frame also
// records how far the shake turned the picture.
// FreiHAND pictures are cropped tight on the hand, so the shake would push part of it out of the
// frame, which a real camera doesn't. ?pad=0.4 sets them in a border that much wider on each side.
// ?move=0 or ?noise=0 turns off part of the shake (to see which part matters).
import { boxAround } from '../src/features/wrist/handBox'
import type { HandModel } from '../src/vision/hand/HandModel'
import { shakyFrame, shakyTurn } from './shaky'

const DATA = 'http://127.0.0.1:5199/data'
const KNUCKLES = [5, 9, 17]
const MIN_SCORE = 0.1 // END_ON_MIN_SCORE, as the app end-on

interface Item { file: string; uv: number[][]; xyz: number[][] }

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error(`image failed: ${src}`))
    img.src = src
  })

/** The picture in a border of its own edge colour, as a new image (the shake needs an image). */
async function padded(img: HTMLImageElement, pad: number): Promise<HTMLImageElement> {
  if (pad <= 0) return img
  const border = Math.round(pad * img.width)
  const canvas = document.createElement('canvas')
  canvas.width = img.width + 2 * border
  canvas.height = img.height + 2 * border
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(img, 0, 0)
  const edge = ctx.getImageData(0, 0, img.width, 1).data
  let r = 0, g = 0, b = 0
  for (let i = 0; i < edge.length; i += 4) [r, g, b] = [r + edge[i], g + edge[i + 1], b + edge[i + 2]]
  const n = edge.length / 4
  ctx.fillStyle = `rgb(${r / n}, ${g / n}, ${b / n})`
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(img, border, border)
  return loadImage(canvas.toDataURL('image/png'))
}

/** files = picture numbers in the manifest; frames per clip; pad = border share on each side. */
export async function runHandClips(set: string, hand: HandModel, files: number[], frames: number, pad: number, shake = { move: true, noise: true }) {
  const manifest: Item[] = await (await fetch(`${DATA}/${set}/manifest.json`)).json()
  const canvas = document.createElement('canvas')
  const out = []
  for (const n of files) {
    const item = manifest[n]
    const original = await loadImage(`${DATA}/${set}/${item.file}`)
    const img = await padded(original, pad)
    canvas.width = img.width
    canvas.height = img.height
    const border = (img.width - original.width) / 2
    const m = border + 0.1 * original.width
    const whole = { x1: m, y1: m, x2: img.width - m, y2: img.height - m, score: 1 }
    let box = whole
    const found = []
    for (let i = 1; i <= frames; i++) {
      shakyFrame(canvas, img, i, shake)
      let points = (await hand.find(canvas, box, (i * 1000) / 30))?.points ?? null
      const good = (p: typeof points) => !!p && KNUCKLES.every((k) => p[k].score >= MIN_SCORE)
      if (box !== whole && !good(points)) points = (await hand.find(canvas, whole, (i * 1000) / 30))?.points ?? null
      box = good(points) ? boxAround(points!) : whole
      found.push({ turn: shake.move ? shakyTurn(i) : 0, hand: points?.map((p) => [p.x, p.y, p.score]) ?? null })
    }
    out.push({ index: n, file: item.file, width: img.width, height: img.height, pad, xyz: item.xyz, uv: item.uv, frames: found })
  }
  hand.dispose()
  return out
}
