/** Colours of the 3D guide: the app's paper, ink and amber, with quiet tones for the person. */
export const COLORS = {
  ink: '#152230',
  arm: '#f59e0b',
  // the person, when the photo textures don't load: navy vest, white shorts and trainers
  skin: '#d9b9a0',
  shirt: '#2f4466',
  shorts: '#e6e8ea',
  shoe: '#cfd4d8',
  sole: '#eef0ee',
  hair: '#4a3a30',
  eye: '#2c3138',
  tableTop: '#e3e7e4',
  tableSide: '#c7cfcb',
  chair: '#aeb8b4',
  normalArc: '#8d99a4',
}

export type Part = 'skin' | 'shirt' | 'shorts' | 'shoe' | 'sole' | 'hair' | 'eye'

/** Key colours the model file uses for each part (tools/guide3d/convert-model.mjs writes them). */
export const PART_KEYS: Record<Part, [number, number, number]> = {
  skin: [200, 160, 140],
  shirt: [230, 230, 230],
  shorts: [190, 170, 120],
  shoe: [90, 90, 90],
  sole: [250, 250, 250],
  hair: [60, 40, 30],
  eye: [20, 20, 20],
}

/** The part a key colour stands for (nearest key, so small rounding in the file doesn't matter). */
export function partOf(r: number, g: number, b: number): Part {
  let best: Part = 'skin'
  let bestDistance = Infinity
  for (const [part, [kr, kg, kb]] of Object.entries(PART_KEYS) as [Part, [number, number, number]][]) {
    const d = (r - kr) ** 2 + (g - kg) ** 2 + (b - kb) ** 2
    if (d < bestDistance) {
      best = part
      bestDistance = d
    }
  }
  return best
}
