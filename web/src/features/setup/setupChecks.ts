export interface Vector {
  x: number
  y: number
  z: number
}

/**
 * A tipped camera squashes the picture up-down, which bends angles.
 * At 10° the squash is 1.5%, worth under 0.5° of error; beyond that it grows quickly.
 */
export const MAX_TILT_DEG = 10
/** Average brightness (0–255) below which the model starts losing joints. */
export const MIN_BRIGHTNESS = 50

/**
 * How far the camera points up or down, from the phone's gravity reading.
 * Upright = gravity lies flat in the screen's plane. Turning the phone sideways
 * (portrait/landscape) doesn't matter: angles don't change when the picture rotates.
 */
export function cameraTilt(gravity: Vector): number | null {
  const size = Math.hypot(gravity.x, gravity.y, gravity.z)
  if (size < 1) return null
  return (Math.asin(Math.min(1, Math.abs(gravity.z) / size)) * 180) / Math.PI
}

/** Average brightness of RGBA pixels, using the usual weights for how bright each colour looks. */
export function meanBrightness(rgba: Uint8ClampedArray): number {
  let sum = 0
  for (let i = 0; i < rgba.length; i += 4) sum += 0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2]
  return sum / (rgba.length / 4)
}

export function setupIssues(tilt: number | null, brightness: number | null): string[] {
  const issues: string[] = []
  if (tilt !== null && tilt > MAX_TILT_DEG) {
    issues.push(`Stand the camera upright (tipped ${Math.round(tilt)}°, keep under ${MAX_TILT_DEG}°)`)
  }
  if (brightness !== null && brightness < MIN_BRIGHTNESS) issues.push('Too dark: add light')
  return issues
}
