import { CatmullRomCurve3, Mesh, MeshBasicMaterial, TubeGeometry, Vector3 } from 'three'
import type { Vec3 } from '../features/guide3d/vec'

/**
 * An arc around a joint, through the directions the moving part takes between two readings
 * (so it always lies in the plane of the movement). Null when the range is too small to draw.
 */
export function rangeArc(centre: Vector3, directions: Vec3[], radius: number, thickness: number, color: string, opacity = 1): Mesh | null {
  if (directions.length < 2) return null
  const points = directions.map((d) => new Vector3(d[0], d[1], d[2]).multiplyScalar(radius).add(centre))
  if (points[0].distanceTo(points[points.length - 1]) < thickness * 2) return null
  const curve = new CatmullRomCurve3(points)
  const material = new MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity === 1 })
  return new Mesh(new TubeGeometry(curve, Math.max(8, directions.length * 2), thickness, 6, false), material)
}

/** Readings from a to b in steps of about 3°. */
export function readingsBetween(a: number, b: number): number[] {
  const n = Math.max(2, Math.ceil(Math.abs(b - a) / 3) + 1)
  return Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1))
}
