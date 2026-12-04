// Finger and thumb geometry on FreiHAND's 3D labels, shared by the finger scoring tools.
// Points: 21 per hand (0 wrist, 1-4 thumb, 5-8 index, 9-12 middle, 13-16 ring, 17-20 little).
// FreiHAND hands are all right hands.

export const FINGERS = { index: [5, 6, 7, 8], middle: [9, 10, 11, 12], ring: [13, 14, 15, 16], little: [17, 18, 19, 20] }
const CHAINS = { thumb: [1, 2, 3, 4], ...FINGERS }
/** Joint name → the three points of its angle (proximal, joint, distal). */
export const JOINTS = { 'thumb MP': [1, 2, 3], 'thumb IP': [2, 3, 4] }
for (const [name, [mcp, pip, dip, tip]] of Object.entries(FINGERS)) {
  JOINTS[`${name} MP`] = [0, mcp, pip]
  JOINTS[`${name} PIP`] = [mcp, pip, dip]
  JOINTS[`${name} DIP`] = [pip, dip, tip]
}
/** Half a finger's width, and how far in front another part must be to hide a point (metres). */
const FINGER_RADIUS = 0.009
const IN_FRONT = 0.005

const sub = (a, b) => a.map((v, i) => v - b[i])
const add = (a, b) => a.map((v, i) => v + b[i])
const scale = (a, k) => a.map((v) => v * k)
const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0)
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const unit = (a) => scale(a, 1 / Math.hypot(...a))
const deg = (r) => (r * 180) / Math.PI
const angleBetween = (u, v) => deg(Math.acos(Math.max(-1, Math.min(1, dot(u, v) / (Math.hypot(...u) * Math.hypot(...v))))))
/** Part of v square to the axis. */
const across = (v, axis) => sub(v, scale(axis, dot(v, axis)))
/** How far a plane with this normal is turned from the picture plane, seen along `sight`. */
const tilt = (normal, sight) => deg(Math.acos(Math.min(1, Math.abs(dot(unit(normal), unit(sight))))))
/** Signed picture angle from u to v (y down): + = clockwise on screen. */
export const turn2d = (u, v) => deg(Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1]))

/** True signed bend in 3D: + toward the palm. MP = flexion about the knuckle line only. */
export function trueBend(xyz, name, [a, b, c]) {
  const u = sub(xyz[b], xyz[a])
  const v = sub(xyz[c], xyz[b])
  const radial = sub(xyz[5], xyz[17])
  if (name.startsWith('thumb')) {
    // Thumb flexion turns it toward the little finger, about the palm's normal.
    const palmar = cross(radial, sub(xyz[9], xyz[0]))
    return Math.sign(dot(cross(u, v), palmar)) * angleBetween(u, v)
  }
  // Fingers flex about the knuckle line (a right-handed turn about the thumb-side direction).
  const axis = unit(across(radial, unit(u)))
  if (name.endsWith(' MP')) {
    const [uu, vv] = [across(u, axis), across(v, axis)]
    return Math.sign(dot(cross(uu, vv), axis)) * angleBetween(uu, vv)
  }
  return Math.sign(dot(cross(u, v), axis)) * angleBetween(u, v)
}

/** Picture turn at a joint, 2D points (no flexion sign): for comparing two sets of points. */
export const jointTurn = (p, [a, b, c]) => turn2d(sub(p[b], p[a]), sub(p[c], p[b]))

/**
 * Signed bend seen in the picture. Fingers: the turn's direction comes from which side faces the
 * camera (right hand, thumb side → flexion turns anticlockwise on screen). Thumb: flexion turns the
 * same way as the hand's line (wrist → middle knuckle) turning toward the little-finger knuckle.
 */
export function pictureBend(p, name, idx, fromIndexSide) {
  const angle = jointTurn(p, idx)
  if (name.startsWith('thumb')) return Math.sign(turn2d(sub(p[9], p[0]), sub(p[17], p[5]))) * angle
  return fromIndexSide ? -angle : angle
}

const toPicture = (point, K) => [(K[0][0] * point[0]) / point[2] + K[0][2], (K[1][1] * point[1]) / point[2] + K[1][2]]

function distanceToSegment(p, a, b) {
  const ab = sub(b, a)
  const t = Math.max(0, Math.min(1, dot(sub(p, a), ab) / (dot(ab, ab) || 1)))
  return { d: Math.hypot(...sub(p, add(a, scale(ab, t)))), t }
}

function insidePolygon(p, poly) {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]
    const [xj, yj] = poly[j]
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

/** Is this point hidden by another finger, the thumb, or the palm (from the 3D labels)? Rough. */
export function hidden(xyz, K, point, ownChain) {
  const P = xyz[point]
  const p = toPicture(P, K)
  const radiusPx = (FINGER_RADIUS * K[0][0]) / P[2]
  for (const [chainName, chain] of Object.entries(CHAINS)) {
    if (chainName === ownChain) continue
    for (let i = 0; i < chain.length - 1; i++) {
      const [A, B] = [xyz[chain[i]], xyz[chain[i + 1]]]
      const { d, t } = distanceToSegment(p, toPicture(A, K), toPicture(B, K))
      if (d < radiusPx && A[2] + t * (B[2] - A[2]) < P[2] - IN_FRONT) return true
    }
  }
  // Palm: wrist and the four knuckles, as a plane.
  if ([0, 1, 5, 9, 13, 17].includes(point)) return false
  if (!insidePolygon(p, [0, 5, 9, 13, 17].map((i) => toPicture(xyz[i], K)))) return false
  const normal = cross(sub(xyz[5], xyz[0]), sub(xyz[17], xyz[0]))
  const along = dot(normal, xyz[0]) / dot(normal, unit(P))
  return along > 0 && along < Math.hypot(...P) - IN_FRONT
}

/** How the camera sees the hand: knuckle-line and palm tilt from the picture plane, and from which side. */
export function handView(xyz) {
  const knuckles = sub(xyz[5], xyz[17])
  const palm = cross(sub(xyz[5], xyz[0]), sub(xyz[17], xyz[0]))
  const sight = xyz[9]
  return {
    /** 0° = fingers seen exactly from the side (knuckle line pointing at the camera). */
    fingers: tilt(knuckles, sight),
    /** 0° = palm (or back) facing the camera. */
    palm: tilt(palm, sight),
    fromIndexSide: dot(knuckles, sight) < 0,
  }
}

/** One row per joint of one picture: truth, picture-label and model bends, view and hiding. */
export function jointRows(item, K, foundHand) {
  const { xyz, uv } = item
  const model = foundHand?.map((p) => p.slice(0, 2))
  const view = handView(xyz)
  return Object.entries(JOINTS).map(([name, idx]) => {
    const thumb = name.startsWith('thumb')
    const finger = name.split(' ')[0]
    const truth = trueBend(xyz, name, idx)
    const plane = cross(sub(xyz[idx[1]], xyz[idx[0]]), sub(xyz[idx[2]], xyz[idx[1]]))
    return {
      name,
      finger,
      idx,
      truth,
      picture: pictureBend(uv, name, idx, view.fromIndexSide),
      model: model ? pictureBend(model, name, idx, view.fromIndexSide) : null,
      modelTurn: model ? jointTurn(model, idx) : null,
      pictureTurn: jointTurn(uv, idx),
      score: foundHand ? Math.min(...idx.map((i) => foundHand[i][2])) : null,
      view: thumb ? view.palm : view.fingers,
      planeView: Math.abs(truth) >= 20 ? tilt(plane, xyz[idx[1]]) : null,
      fromIndexSide: view.fromIndexSide,
      nearest: thumb ? null : finger === 'index' ? view.fromIndexSide : finger === 'little' ? !view.fromIndexSide : false,
      hidden: idx.filter((i) => i !== 0).some((i) => hidden(xyz, K, i, finger)),
      // Knuckle spread over the hand's length, as the app's side-on check measures it.
      spread: model ? Math.hypot(...sub(model[5], model[17])) / Math.hypot(...sub(model[9], model[0])) : null,
      pictureSpread: Math.hypot(...sub(uv[5], uv[17])) / Math.hypot(...sub(uv[9], uv[0])),
    }
  })
}

/** Picture number from a FreiHAND file name (evaluation/rgb/00000123.jpg → 123), for its camera. */
export const pictureNumber = (file) => Number(file.match(/(\d+)\.jpg$/)[1])
