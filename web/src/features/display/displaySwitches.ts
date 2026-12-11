/**
 * Display switches read from the address, for comparing the same screens with a layer on or off.
 * The app opens with golden spacing, the navy palette, silhouette bodies and the simple patient page.
 * Each can be turned back: ?golden=0, ?palette=sage (or deep, sky, teal), ?body=photo, ?view=full.
 */
export type Palette = 'navy' | 'deep' | 'sky' | 'teal'
const PALETTES: Palette[] = ['navy', 'deep', 'sky', 'teal']

export interface DisplaySwitches {
  /** The golden-ratio layer (golden.css). */
  golden: boolean
  /** One of the owner's palettes, each in its own stylesheet (palette-navy.css, palette-deep.css, palette-sky.css, palette-teal.css). */
  palette: Palette | null
  /** Smooth silhouettes instead of the realistic body pictures (body-silhouette.css). */
  body: 'silhouette' | null
  /** The simpler patient page: one card per joint, today's numbers, the body beside one wide chart (simple.css). */
  view: 'simple' | null
  /** Developer details on the camera screen (the tracker menu and the frame readout) open at once. */
  dev: boolean
}

export function readSwitches(search: string): DisplaySwitches {
  const q = new URLSearchParams(search)
  return {
    golden: q.get('golden') !== '0',
    // "sage" is the first light palette, the stylesheet's own colours with no palette layer.
    palette: q.get('palette') === 'sage' ? null : (PALETTES.find((p) => p === q.get('palette')) ?? 'navy'),
    body: q.get('body') === 'photo' ? null : 'silhouette',
    view: q.get('view') === 'full' ? null : 'simple',
    dev: q.get('dev') === '1',
  }
}

/** The golden-ratio layer is on unless the address turns it off with ?golden=0. */
export function goldenLayerOn(search: string): boolean {
  return readSwitches(search).golden
}

/** The classes on <html> that each switch's stylesheet is scoped under. */
export function switchClasses(s: DisplaySwitches): string[] {
  return [s.golden && 'golden', s.palette && `palette-${s.palette}`, s.body && `body-${s.body}`, s.view && `view-${s.view}`].filter((c): c is string => Boolean(c))
}

/** The silhouette colour the body map draws: the palette's own, or sage on the default palette; null keeps the realistic picture. */
export function silhouetteColour(s: DisplaySwitches): 'sage' | Palette | null {
  if (s.body !== 'silhouette') return null
  return s.palette ?? 'sage'
}
