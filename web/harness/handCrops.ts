// Hand-only pictures (FreiHAND): the hand model gets the whole picture as the hand's box.
import type { HandModel } from '../src/vision/hand/HandModel'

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

export async function runHandCrops(set: string, hand: HandModel) {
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
    const points = await hand.find(canvas, { x1: m, y1: m, x2: img.width - m, y2: img.height - m, score: 1 })
    rows.push({ ...item, foundHand: points?.map((p) => [p.x, p.y, p.score]) ?? null })
  }
  hand.dispose()
  return rows
}
