// Per-avatar rules for the flat part colours (used when the photo textures don't load).
// Each rule gets the texture colour (0–1 rgb), its UV (v up) and the height in metres.

/** Key colours per part; the app recolours them (src/guide3d/palette.ts must use the same keys). */
export const PARTS = {
  skin: [200, 160, 140],
  shirt: [230, 230, 230],
  shorts: [190, 170, 120],
  shoe: [90, 90, 90],
  sole: [250, 250, 250],
  hair: [60, 40, 30],
  eye: [20, 20, 20],
}

export function hsv([r, g, b]) {
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const d = max - min
  let h = 0
  if (d > 0) {
    if (max === r) h = ((g - b) / d) % 6
    else if (max === g) h = (b - r) / d + 2
    else h = (r - g) / d + 4
    h *= 60
    if (h < 0) h += 360
  }
  return { h, s: max === 0 ? 0 : d / max, v: max }
}

/** Shoes and soles by height (their texture islands touch the clothes'). */
function footPart(rgb, height, skinLike) {
  const { s, v } = hsv(rgb)
  if (height < 0.025 && !skinLike) return 'sole'
  if (height < 0.14 && !skinLike) return v > 0.85 && s < 0.08 ? 'sole' : 'shoe'
  return null
}

/** Male_Adult_01: white polo with brown stripes, khaki shorts. */
function adult01Body(rgb, u, v, height) {
  const { h, s } = hsv(rgb)
  const skinLike = s > 0.25 && (h < 32 || h > 340)
  const foot = footPart(rgb, height, skinLike)
  if (foot) return foot
  if (u > 0.31 && u < 0.69 && v > 0.12) return 'shirt' // the torso is the middle column of the texture
  if (s < 0.22) return 'shirt' // sleeves and collar
  if (h >= 32 && h < 70) return 'shorts'
  return 'skin'
}

/** Sports_Male_04: navy tank top, white shorts, white trainers with red trim. */
function sports04Body(rgb, _u, _v, height) {
  const { h, s, v } = hsv(rgb)
  const skinLike = s > 0.2 && s < 0.62 && v > 0.25 && (h < 35 || h > 340)
  const foot = footPart(rgb, height, skinLike)
  if (foot) return foot
  if (h >= 190 && h < 265 && s > 0.2) return 'shirt'
  if (s < 0.18) return 'shorts'
  return 'skin'
}

/** Head parts: eyeballs by distance from the eye bones, hair by colour (it is painted on the scalp). */
export function headPart(rgb, u, v, _height, eyeDistance) {
  const { s, v: val } = hsv(rgb)
  if (eyeDistance < 0.016) return 'eye'
  // the inside of the mouth sits in the bottom-left corner of the head texture, dark red
  if (v < 0.42 && u < 0.4 && val < 0.5) return 'eye'
  if (val < 0.36 && s > 0.2) return 'hair'
  return 'skin'
}

export const BODY_RULES = { Male_Adult_01: adult01Body, Sports_Male_04: sports04Body }

/** 255 for skin, 0 for hair, smooth in between (hair is dark and a little saturated). */
export function skinShare(rgb) {
  const { s, v } = hsv(rgb)
  const t = Math.max(0, Math.min(1, (v - 0.3) / 0.14))
  const hair = s > 0.15 ? 1 - t * t * (3 - 2 * t) : 0
  return Math.round(255 * (1 - hair))
}
