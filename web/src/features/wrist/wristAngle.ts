type Point = { x: number; y: number }

const degrees = (rad: number) => (rad * 180) / Math.PI
const cross = (u: Point, v: Point) => u.x * v.y - u.y * v.x
const dot = (u: Point, v: Point) => u.x * v.x + u.y * v.y
const minus = (a: Point, b: Point) => ({ x: a.x - b.x, y: a.y - b.y })

/**
 * Wrist angle seen in the picture, as the goniometer is placed: the forearm (elbow → wrist)
 * against the third metacarpal (hand wrist → middle knuckle). Points in pixels.
 * Positive = turned toward `toward` (a direction in the picture), negative = the other way.
 */
export function wristAngle2D(elbow: Point, wrist: Point, handWrist: Point, middleKnuckle: Point, toward: Point): number {
  const forearm = minus(wrist, elbow)
  const metacarpal = minus(middleKnuckle, handWrist)
  const angle = degrees(Math.atan2(cross(forearm, metacarpal), dot(forearm, metacarpal)))
  return Math.sign(cross(forearm, toward)) < 0 ? -angle : angle
}

/** The little-finger side of the hand, seen in the picture: index knuckle → little-finger knuckle. */
export const littleFingerSide = (indexKnuckle: Point, littleKnuckle: Point) => minus(littleKnuckle, indexKnuckle)
