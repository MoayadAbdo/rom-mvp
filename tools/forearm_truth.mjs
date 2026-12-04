// True forearm-rotation geometry of one FreiHAND hand, from its precise 3D points (camera space,
// x right, y down, z away from the camera). Shared by score_forearm_freihand and replay_forearm.
//
// Hand axis = wrist → middle knuckle (stands in for the forearm: the wrist is kept straight).
// The "pencil" = the knuckle line, little-finger knuckle → index knuckle (points to the thumb side).
const WRIST = 0
const INDEX = 5
const MIDDLE = 9
const LITTLE = 17
const FINGERS = [[5, 6, 7], [9, 10, 11], [13, 14, 15], [17, 18, 19]]

export const deg = (r) => (r * 180) / Math.PI
export const sub = (a, b) => a.map((v, i) => v - b[i])
const add = (a, b) => a.map((v, i) => v + b[i])
const scale = (a, s) => a.map((v) => v * s)
const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0)
export const norm = (a) => Math.hypot(...a)
const unit = (a) => scale(a, 1 / norm(a))
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const without = (v, axis) => sub(v, scale(axis, dot(v, axis)))
export const wrap = (d) => ((((d + 180) % 360) + 360) % 360) - 180
export const angleBetween = (u, v) => deg(Math.acos(Math.max(-1, Math.min(1, dot(u, v) / (norm(u) * norm(v))))))

/** Picture angle of a 2D line from straight up, clockwise positive (x right, y down). */
export const pictureAngle = (from, to) => deg(Math.atan2(to[0] - from[0], -(to[1] - from[1])))

/** How bent the four fingers are (mean of knuckle + middle-joint bends, degrees); a fist is ~180. */
function curl(p) {
  const bends = FINGERS.map(([mcp, pip, dip]) => angleBetween(sub(p[mcp], p[WRIST]), sub(p[pip], p[mcp])) + angleBetween(sub(p[pip], p[mcp]), sub(p[dip], p[pip])))
  return bends.reduce((a, b) => a + b, 0) / bends.length
}

/**
 * view: 0° = hand pointing straight at the camera, 180° = straight away.
 * rotation: the knuckle line's turn about the hand axis from the camera's up direction, degrees,
 *   clockwise as the camera sees it (the same sense as pictureAngle).
 * outOfPicture: side-on, how far the knuckle line is turned out of the picture (0 = face-on, 90 = edge-on).
 * widthPerBone: knuckle line across the axis ÷ hand bone length (3D).
 */
export function truth(xyz) {
  const axis = unit(sub(xyz[MIDDLE], xyz[WRIST]))
  const ray = unit(scale(add(xyz[WRIST], xyz[MIDDLE]), 0.5))
  const view = angleBetween(axis, scale(ray, -1))
  // Turn axis pointing at the camera, so angles read the same way as in the picture.
  const toward = dot(axis, ray) < 0 ? axis : scale(axis, -1)
  const up = unit(without([0, -1, 0], toward))
  const right = cross(up, toward)
  const knuckles = without(sub(xyz[INDEX], xyz[LITTLE]), toward)
  const rotation = deg(Math.atan2(dot(knuckles, right), dot(knuckles, up)))
  const across = unit(cross(ray, axis))
  const outOfPicture = deg(Math.acos(Math.min(1, Math.abs(dot(unit(knuckles), across)))))
  const widthPerBone = norm(knuckles) / norm(sub(xyz[MIDDLE], xyz[WRIST]))
  return { view, rotation, outOfPicture, widthPerBone, curl: curl(xyz) }
}

/** Two-way random, absolute agreement, single measure (Shrout and Fleiss ICC(2,1)); rows = subjects. */
export function icc21(rows) {
  const n = rows.length
  const k = rows[0].length
  const grand = rows.flat().reduce((a, b) => a + b, 0) / (n * k)
  const rowMean = rows.map((r) => r.reduce((a, b) => a + b, 0) / k)
  const colMean = Array.from({ length: k }, (_, j) => rows.reduce((s, r) => s + r[j], 0) / n)
  const msr = (k * rowMean.reduce((s, m) => s + (m - grand) ** 2, 0)) / (n - 1)
  const msc = (n * colMean.reduce((s, m) => s + (m - grand) ** 2, 0)) / (k - 1)
  let sse = 0
  rows.forEach((r, i) => r.forEach((x, j) => (sse += (x - rowMean[i] - colMean[j] + grand) ** 2)))
  const mse = sse / ((n - 1) * (k - 1))
  return (msr - mse) / (msr + (k - 1) * mse + (k * (msc - mse)) / n)
}

/** MANO's open wrist edge (the vertices hand-closing code joins up), from FreiHAND's per-picture mesh. */
const WRIST_EDGE = [121, 214, 215, 279, 239, 234, 92, 38, 122, 118, 117, 119, 120, 108, 79, 78]

/**
 * Where the goniometer goes: the wrist's width line (main direction of the mesh's wrist edge, across
 * the hand axis), turned like truth().rotation. Pointed to the thumb side, as the knuckle line is.
 */
export function wristLineRotation(xyz, verts) {
  const ring = WRIST_EDGE.map((k) => verts[k])
  const c = ring.reduce((s, v) => s.map((x, j) => x + v[j] / ring.length), [0, 0, 0])
  const axis = unit(sub(xyz[MIDDLE], xyz[WRIST]))
  const ray = unit(scale(add(xyz[WRIST], xyz[MIDDLE]), 0.5))
  const toward = dot(axis, ray) < 0 ? axis : scale(axis, -1)
  const up = unit(without([0, -1, 0], toward))
  const right = cross(up, toward)
  const e1 = unit(without(sub(xyz[INDEX], xyz[LITTLE]), toward))
  const e2 = cross(toward, e1)
  let sxx = 0, syy = 0, sxy = 0
  for (const v of ring) {
    const d = sub(v, c)
    const x = dot(d, e1), y = dot(d, e2)
    sxx += x * x
    syy += y * y
    sxy += x * y
  }
  const t = 0.5 * Math.atan2(2 * sxy, sxx - syy)
  const dir = [0, 1, 2].map((j) => Math.cos(t) * e1[j] + Math.sin(t) * e2[j])
  return deg(Math.atan2(dot(dir, right), dot(dir, up)))
}
