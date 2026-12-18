// Hand-only pictures (FreiHAND): the hand model gets the whole picture as the hand's box.
import type { HandFinder, HandModel } from '../src/vision/hand/HandModel'
import { biggest } from '../src/vision/hand/WithHand'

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

/** finder: look where the hand finder finds the biggest hand (as the app does for close-ups) instead of the fixed box. */
export async function runHandCrops(set: string, hand: HandModel, finder?: HandFinder) {
  const manifest: Item[] = await (await fetch(`${DATA}/${set}/manifest.json`)).json()
  const canvas = document.createElement('canvas')
  const rows = []
  for (const item of manifest) {
    const img = await loadImage(`${DATA}/${set}/${item.file}`)
    canvas.width = img.width
    canvas.height = img.height
    canvas.getContext('2d')!.drawImage(img, 0, 0)
    // The labeled hand fills these pictures; the box is the picture shrunk to the hand's usual share.
    const m = 0.1 * img.width
    const fixed = { x1: m, y1: m, x2: img.width - m, y2: img.height - m, score: 1 }
    const box = finder ? biggest(await finder.findAll(canvas, img.width, img.height)) : fixed
    const points = box ? ((await hand.find(canvas, box))?.points ?? null) : null
    rows.push({ ...item, finderBox: finder ? box : undefined, foundHand: points?.map((p) => [p.x, p.y, p.score]) ?? null })
  }
  hand.dispose()
  finder?.dispose()
  return rows
}
