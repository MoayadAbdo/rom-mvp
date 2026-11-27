import type { Vector3 } from './types'

const subtract = (p: Vector3, q: Vector3): Vector3 => ({
  x: p.x - q.x,
  y: p.y - q.y,
  z: p.z - q.z,
})

const dot = (u: Vector3, v: Vector3) => u.x * v.x + u.y * v.y + u.z * v.z
const length = (u: Vector3) => Math.sqrt(dot(u, u))

/** Angle in degrees at point b, between the lines b→a and b→c. */
export function interiorAngle(a: Vector3, b: Vector3, c: Vector3): number {
  const u = subtract(a, b)
  const v = subtract(c, b)
  const size = length(u) * length(v)
  if (size === 0) return NaN
  const cos = Math.min(1, Math.max(-1, dot(u, v) / size))
  return (Math.acos(cos) * 180) / Math.PI
}

/** Clinical reading: straight limb = 0°, fully bent = larger. */
export const flexionAngle = (a: Vector3, b: Vector3, c: Vector3) =>
  180 - interiorAngle(a, b, c)
