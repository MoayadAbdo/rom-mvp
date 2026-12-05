// Readings of one InterHand harness row, shared by the scoring tools: the app's own (readStep in the
// harness), the same 2D bend recomputed here, and MediaPipe's 3D world points.
import { JOINTS, trueBend } from './freihand_fingers.mjs'
import { KEY_NAME, asRight } from './ih_truth.mjs'

const deg = (r) => (r * 180) / Math.PI
const turn = (u, v) => deg(Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1]))
const minus = (a, b) => [a[0] - b[0], a[1] - b[1]]
const FLEXION_TURN = { right: { thumb: -1, little: 1 }, left: { thumb: 1, little: -1 } }
export const KEY_IDX = Object.fromEntries(Object.entries(KEY_NAME).map(([k, n]) => [k, JOINTS[n]]))
export const STEP_EDGE = { 'open-thumb': 'thumb', 'curl-index': 'thumb', 'curl-middle': 'thumb', 'open-little': 'little', 'curl-little': 'little', 'curl-ring': 'little' }

/** The app's 2D bend (fingerBend2D / thumbBend2D in fingerAngle.ts), on picture points in pixels. */
export function flat(pts, key, side, edge) {
  const [a, b, c] = KEY_IDX[key].map((i) => pts[i])
  if (key.startsWith('thumb')) {
    const way = Math.sign(turn(minus(pts[9], pts[0]), minus(pts[17], pts[5])))
    return way * turn(minus(b, a), minus(c, b))
  }
  return FLEXION_TURN[side][edge] * turn(minus(b, a), minus(c, b))
}

/** One joint's reading for one step: 'app' | 'flat' | 'world' | 'avg' (2D bend on the mean of this row's and `other`'s points). */
export function readingOf(row, stepId, key, reading, other) {
  if (reading === 'app') return row.steps?.[stepId]?.angles?.[key]
  if (!row.pts) return undefined
  if (reading === 'avg') return other?.pts ? flat(row.pts.map((p, i) => [(p[0] + other.pts[i][0]) / 2, (p[1] + other.pts[i][1]) / 2]), key, row.side, STEP_EDGE[stepId]) : undefined
  if (reading === 'flat') return flat(row.pts, key, row.side, STEP_EDGE[stepId])
  if (reading === 'world') return row.world ? trueBend(asRight(row.world, row.side), KEY_NAME[key], KEY_IDX[key]) : undefined
  throw new Error(`unknown reading ${reading}`)
}
