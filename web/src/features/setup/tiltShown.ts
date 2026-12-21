import { MAX_TILT_DEG } from './setupChecks'

/**
 * Whether two tilt readings show the same: the camera check only tells whether the tilt is within
 * MAX_TILT_DEG and, when it isn't, the tilt in whole degrees.
 */
export function sameTiltShown(a: number | null, b: number | null): boolean {
  if (a === null || b === null) return a === b
  const upright = a <= MAX_TILT_DEG
  if (upright !== b <= MAX_TILT_DEG) return false
  return upright || Math.round(a) === Math.round(b)
}
