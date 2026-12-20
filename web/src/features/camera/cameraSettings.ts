export type Facing = 'user' | 'environment'

/** A camera's zoom range, where the browser lets the page set it (Chrome on Android; not Safari). */
export interface ZoomRange {
  min: number
  max: number
  step: number
}

/** The picture size asked for; the camera may give another (see videoActual). */
export const ASKED_SIZE = { width: 1280, height: 720 } as const

/**
 * What to ask the camera for: the chosen camera or the front/back one, at 1280×720, without the
 * browser cropping or scaling the picture (tablets gave very different views: one wide, one close).
 */
export function cameraConstraints(facing: Facing, deviceId: string | null): MediaStreamConstraints {
  const video: MediaTrackConstraints & { resizeMode?: ConstrainDOMString } = {
    ...(deviceId ? { deviceId: { exact: deviceId } } : { facingMode: facing }),
    width: { ideal: ASKED_SIZE.width },
    height: { ideal: ASKED_SIZE.height },
    aspectRatio: { ideal: 16 / 9 },
    resizeMode: { ideal: 'none' },
  }
  return { video, audio: false }
}

/** The camera's zoom range, or null when the page can't change it. */
export function zoomRange(capabilities: unknown): ZoomRange | null {
  const zoom = (capabilities as { zoom?: { min?: number; max?: number; step?: number } } | null)?.zoom
  if (!zoom || zoom.min === undefined || zoom.max === undefined || !(zoom.max > zoom.min)) return null
  return { min: zoom.min, max: zoom.max, step: zoom.step || 0.1 }
}

/** The zoom to start at: the saved one if it is in range, else the widest view. */
export const startZoom = (range: ZoomRange, saved: number | null) =>
  saved !== null && saved >= range.min && saved <= range.max ? saved : range.min

/** iPads with Center Stage zoom in on faces by themselves; only the person can turn it off. */
export const isIpad = (userAgent: string, platform: string, touchPoints: number) =>
  /iPad/.test(userAgent) || (platform === 'MacIntel' && touchPoints > 1)
