import { UP } from './armPose'
import { type Vec3, add, cross, dot, normalize, scale } from './vec'

export interface Fit {
  target: Vec3
  distance: number
}

/**
 * Where to aim and how far back to stand so every point fits in the picture, looking along -view.
 * fov is the vertical field of view in degrees; aspect = width ÷ height; margin 0.1 = 10% spare.
 */
export function fitPoints(points: Vec3[], view: Vec3, fov: number, aspect: number, margin = 0.1): Fit {
  const z = normalize(view)
  const side = cross(UP, z)
  const x = normalize(dot(side, side) > 1e-6 ? side : [1, 0, 0])
  const y = cross(z, x)
  const coords = points.map((p) => [dot(p, x), dot(p, y), dot(p, z)])
  const mid = (i: number) => (Math.min(...coords.map((c) => c[i])) + Math.max(...coords.map((c) => c[i]))) / 2
  const [ax, by, cz] = [mid(0), mid(1), mid(2)]
  const tanV = Math.tan((fov * Math.PI) / 360)
  const tanH = tanV * aspect
  let distance = 0
  for (const [a, b, c] of coords) {
    distance = Math.max(distance, c - cz + Math.abs(a - ax) / tanH, c - cz + Math.abs(b - by) / tanV)
  }
  const target = add(add(scale(x, ax), scale(y, by)), scale(z, cz))
  return { target, distance: distance * (1 + margin) }
}
