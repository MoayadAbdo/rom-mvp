// The textured model's pictures, from a Rocketbox avatar's TGA files. Each atlas holds the body
// texture on the left half and the head texture on the right (the model's UVs are set to match).
//   skin.webp     colour, full size (4096×2048)
//   normal.webp   surface detail (cloth folds, knuckles, pores), full size
//   surface.webp  red = how much is skin (for the light that passes into it), green = roughness
//   hair.webp     hair cards and lashes, see-through (only avatars that have them)
// Needs cwebp (brew install webp).
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { hsv } from './avatars.mjs'
import { readTga, shrink, writePng } from './tga.mjs'

/** Two pictures of the same size side by side. */
function sideBySide(left, right) {
  const out = { width: left.width * 2, height: left.height, data: new Uint8Array(left.width * 2 * left.height * 4) }
  for (let y = 0; y < left.height; y++) {
    out.data.set(left.data.subarray(y * left.width * 4, (y + 1) * left.width * 4), y * out.width * 4)
    out.data.set(right.data.subarray(y * right.width * 4, (y + 1) * right.width * 4), (y * out.width + left.width) * 4)
  }
  return out
}

/**
 * Grows each texture island outward over the black background, so smaller mip levels don't
 * draw dark lines along the seams.
 */
function dilate(img, passes) {
  const { width: w, height: h } = img
  let data = img.data
  const filled = new Uint8Array(w * h)
  for (let i = 0; i < w * h; i++) filled[i] = data[i * 4] + data[i * 4 + 1] + data[i * 4 + 2] > 0 ? 1 : 0
  for (let p = 0; p < passes; p++) {
    const next = data.slice()
    const grown = []
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = y * w + x
        if (filled[i]) continue
        const s = [0, 0, 0]
        let n = 0
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + dx
          const ny = y + dy
          if (nx < 0 || ny < 0 || nx >= w || ny >= h || !filled[ny * w + nx]) continue
          const o = (ny * w + nx) * 4
          s[0] += data[o]
          s[1] += data[o + 1]
          s[2] += data[o + 2]
          n++
        }
        if (!n) continue
        next.set([Math.round(s[0] / n), Math.round(s[1] / n), Math.round(s[2] / n), 255], i * 4)
        grown.push(i)
      }
    for (const i of grown) filled[i] = 1
    data = next
  }
  return { width: w, height: h, data }
}

/** Roughness for each kind of surface, before the specular map makes shiny spots (eyes, lips) smoother. */
const ROUGHNESS = { skin: 0.56, hair: 0.62, cloth: 0.86 }

/** Skin share (0–255) and roughness (0–255) of one texel, from its colour and specular value. */
function surfaceOf(rgb, spec, isHead) {
  const { h, s, v } = hsv(rgb)
  const kind = isHead && v < 0.36 && s > 0.2 ? 'hair' : s > 0.2 && s < 0.62 && v > 0.25 && (h < 35 || h > 340) ? 'skin' : 'cloth'
  const head = isHead && kind === 'cloth' ? 'skin' : kind // the head has no cloth: eyes and lips count as skin
  const rough = Math.max(0.1, Math.min(0.92, ROUGHNESS[head] - spec * 1.1))
  return [head === 'skin' ? 255 : 0, Math.round(rough * 255)]
}

function surfaceMap(color, spec, isHead) {
  const out = { width: color.width, height: color.height, data: new Uint8Array(color.data.length) }
  for (let i = 0; i < color.width * color.height; i++) {
    const o = i * 4
    const [skin, rough] = surfaceOf([color.data[o] / 255, color.data[o + 1] / 255, color.data[o + 2] / 255], spec.data[o] / 255, isHead)
    out.data.set([skin, rough, 0, 255], o)
  }
  return out
}

function webp(img, alpha, out, quality, temp) {
  const png = join(temp, 'texture.png')
  writeFileSync(png, writePng(img, alpha))
  execFileSync('cwebp', ['-quiet', '-m', '6', '-q', String(quality), ...(alpha ? ['-alpha_q', '100', '-exact'] : ['-sharp_yuv']), png, '-o', out])
  console.log('wrote', out, (readFileSync(out).length / 1024).toFixed(0), 'KB')
}

/** Writes the atlases into `at`. `avatar` = { dir, prefix }. */
export function writeTextures(at, { dir, prefix }) {
  mkdirSync(at, { recursive: true })
  const temp = join(at, '.temp')
  mkdirSync(temp, { recursive: true })
  const tga = (name) => readTga(readFileSync(join(dir, `${prefix}_${name}.tga`)))
  const color = { body: tga('body_color'), head: tga('head_color') }
  webp(dilate(sideBySide(color.body, color.head), 24), false, join(at, 'skin.webp'), 88, temp)
  webp(sideBySide(tga('body_normal'), tga('head_normal')), false, join(at, 'normal.webp'), 80, temp)
  const half = { body: shrink(color.body, 2), head: shrink(color.head, 2) }
  const spec = { body: shrink(tga('body_specular'), 2), head: shrink(tga('head_specular'), 2) }
  const surface = sideBySide(surfaceMap(half.body, spec.body, false), surfaceMap(half.head, spec.head, true))
  webp(shrink(surface, 2), false, join(at, 'surface.webp'), 85, temp)
  if (existsSync(join(dir, `${prefix}_opacity_color.tga`))) webp(shrink(tga('opacity_color'), 2), true, join(at, 'hair.webp'), 85, temp)
  rmSync(temp, { recursive: true })
}
