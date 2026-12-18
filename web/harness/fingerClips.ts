// Still-finger clips: each hand picture (FreiHAND) becomes a shaky 30 fps video and the hand model
// runs on every frame. Like the app, the hand is followed: each look is a box around last frame's
// hand; the first look (or after losing it) is the picture's middle, where the hand is.
import { boxAround } from '../src/features/wrist/handBox'
import { HAND_MIN_SCORE } from '../src/features/wrist/handIndex'
import type { HandModel, HandPoints } from '../src/vision/hand/HandModel'
import type { Box } from '../src/vision/rtm/rtmImage'
import { shakyFrame } from './shaky'

const DATA = 'http://127.0.0.1:5199/data'
/** Wrist and knuckles must be seen to follow the hand (as in the app). */
const KEY = [0, 5, 9, 17]
/** Shake offset between the two clips of one picture, so they shake differently. */
const REPEAT_OFFSET = 500

interface Clip { name: string; file: string; dir: string; repeat: number; frames: number; fps: number }

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error(`image failed: ${src}`))
    img.src = src
  })

const confident = (hand: HandPoints | null): hand is HandPoints => !!hand && KEY.every((k) => hand[k].score >= HAND_MIN_SCORE)

export async function runFingerClips(set: string, hand: HandModel) {
  const clips: Clip[] = await (await fetch(`${DATA}/${set}/sequences.json`)).json()
  const out = []
  for (const clip of clips) {
    const img = await loadImage(`${DATA}/${clip.dir}/${clip.file}`)
    const canvas = document.createElement('canvas')
    canvas.width = img.width
    canvas.height = img.height
    const m = 0.1 * img.width
    const firstLook: Box = { x1: m, y1: m, x2: img.width - m, y2: img.height - m, score: 1 }
    let box = firstLook
    const frames = []
    for (let i = 1; i <= clip.frames; i++) {
      shakyFrame(canvas, img, i + clip.repeat * REPEAT_OFFSET)
      const found = (await hand.find(canvas, box, (i * 1000) / clip.fps))?.points ?? null
      box = confident(found) ? boxAround(found) : firstLook
      frames.push(found?.map((p) => [Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10, Math.round(p.score * 1000) / 1000]) ?? null)
    }
    out.push({ ...clip, width: canvas.width, height: canvas.height, frames })
    console.log(`[harness] clip ${clip.name} done`)
  }
  hand.dispose()
  return out
}
