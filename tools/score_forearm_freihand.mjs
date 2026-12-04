// Can forearm rotation be read from the hand in a picture? Uses the FreiHAND test set (precise 3D
// hand points, camera space) and the hand model's points on the same pictures.
//
// Hand axis = wrist → middle knuckle (stands in for the forearm: the wrist is kept straight).
// The "pencil" = the knuckle line, little-finger knuckle → index knuckle (points to the thumb side).
// True rotation = the knuckle line's angle about the hand axis, from the camera's up direction
// (gravity, when the camera stands upright).
//
// Setups scored:
//   end-on   Forearm points at the camera (or away). The knuckle line turns in the picture like the
//            pencil, so its picture angle from straight up is the reading.
//   side-on  Hand axis across the picture. Turning only shortens the knuckle line in the picture:
//            reading = arccos(seen width ÷ width at the start), side camera (face-on at 0°), or
//            arcsin(…) with the hand edge-on at 0° (camera in front, forearm upright).
//
// With --anno <FreiHAND folder>: the whole chain against where the goniometer goes (the wrist's width
// line on FreiHAND's MANO mesh), using the app's correction for the knuckle line's own tilt.
//
// Usage: node tools/score_forearm_freihand.mjs <handcrops result.json> [--json out.json] [--anno <dir>]
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { deg, norm, pictureAngle, sub, truth, wristLineRotation, wrap } from './forearm_truth.mjs'

const WRIST = 0
const INDEX = 5
const MIDDLE = 9
const RING = 13
const LITTLE = 17

const add = (a, b) => a.map((v, i) => v + b[i])
const scale = (a, s) => a.map((v) => v * s)
const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0)

const finite = (xs) => xs.filter(Number.isFinite)
const quantile = (xs, q) => {
  const s = finite(xs).sort((a, b) => a - b)
  return s.length ? s[Math.min(s.length - 1, Math.floor(q * s.length))] : NaN
}
const median = (xs) => quantile(xs, 0.5)
const share = (xs, f) => (xs.length ? finite(xs).filter(f).length / xs.length : NaN)
const pct = (x) => (Number.isFinite(x) ? `${Math.round(100 * x)}%` : '–')
const f1 = (x) => (Number.isFinite(x) ? x.toFixed(1) : '–')

/** 2D line through several points (main direction), pointing from the first point's side to the last's. */
function fitLine2D(points) {
  const c = points.reduce((s, p) => add(s, p), [0, 0]).map((v) => v / points.length)
  let sxx = 0, syy = 0, sxy = 0
  for (const p of points) {
    const d = sub(p, c)
    sxx += d[0] * d[0]
    syy += d[1] * d[1]
    sxy += d[0] * d[1]
  }
  const t = 0.5 * Math.atan2(2 * sxy, sxx - syy)
  let dir = [Math.cos(t), Math.sin(t)]
  if (dot(dir, sub(points[points.length - 1], points[0])) < 0) dir = scale(dir, -1)
  return dir
}

/** Side-on reading from picture points: knuckle width across the bone ÷ bone length, against the true ratio. */
function sideOnRatio(pts) {
  const bone = sub(pts[MIDDLE], pts[WRIST])
  const k = sub(pts[INDEX], pts[LITTLE])
  return Math.abs(k[0] * bone[1] - k[1] * bone[0]) / norm(bone) / norm(bone)
}

const minScore = (found, idx) => Math.min(...idx.map((i) => found[i][2]))

const [path, ...rest] = process.argv.slice(2)
const option = (name) => (rest.includes(name) ? rest[rest.indexOf(name) + 1] : null)
const jsonOut = option('--json')
const annoDir = option('--anno')
/** The app's correction (web/src/features/forearm/forearmAngle.ts, KNUCKLE_LINE_OFFSET). */
const KNUCKLE_LINE_OFFSET = 14.5
const result = JSON.parse(readFileSync(path, 'utf8'))
if (result.error) throw new Error(result.error)

const rows = result.data.map((r) => {
  const t = truth(r.xyz)
  const row = { file: r.file, ...t }
  row.labelLine = wrap(pictureAngle(r.uv[LITTLE], r.uv[INDEX]) - t.rotation)
  row.labelFit = wrap(deg(Math.atan2(...(([x, y]) => [x, -y])(fitLine2D([LITTLE, RING, MIDDLE, INDEX].map((i) => r.uv[i]))))) - t.rotation)
  row.labelSideOn = deg(Math.acos(Math.min(1, sideOnRatio(r.uv) / t.widthPerBone)))
  row.labelEdgeOn = deg(Math.asin(Math.min(1, sideOnRatio(r.uv) / t.widthPerBone)))
  if (r.foundHand) {
    const f = r.foundHand
    const p = f.map((q) => q.slice(0, 2))
    row.score = minScore(f, [WRIST, INDEX, MIDDLE, LITTLE])
    row.modelLine = wrap(pictureAngle(p[LITTLE], p[INDEX]) - t.rotation)
    row.modelFit = wrap(deg(Math.atan2(...(([x, y]) => [x, -y])(fitLine2D([LITTLE, RING, MIDDLE, INDEX].map((i) => p[i]))))) - t.rotation)
    row.modelVsLabel = wrap(pictureAngle(p[LITTLE], p[INDEX]) - pictureAngle(r.uv[LITTLE], r.uv[INDEX]))
    row.modelSideOn = deg(Math.acos(Math.min(1, sideOnRatio(p) / t.widthPerBone)))
    row.modelEdgeOn = deg(Math.asin(Math.min(1, sideOnRatio(p) / t.widthPerBone)))
    row.pointErr = Math.max(...[WRIST, INDEX, MIDDLE, LITTLE].map((i) => norm(sub(p[i], r.uv[i]))))
    row.knucklePx = norm(sub(r.uv[INDEX], r.uv[LITTLE]))
  }
  return row
})

function summary(name, group, key, extra = '') {
  const e = group.map((r) => Math.abs(r[key]))
  console.log(
    `  ${name.padEnd(34)} n=${String(group.length).padStart(4)}  median ${f1(median(e)).padStart(5)}°  p90 ${f1(quantile(e, 0.9)).padStart(5)}°  under 9° ${pct(share(e, (x) => x < 9)).padStart(4)}  flipped (>90°) ${pct(share(e, (x) => x > 90)).padStart(3)}${extra}`,
  )
}

console.log(`== ${result.model}: ${rows.length} FreiHAND test pictures, ${rows.filter((r) => r.score !== undefined).length} with the hand found`)
console.log(`\nHow the hand points (0° = at the camera, 180° = away):`)
for (const [lo, hi] of [[0, 15], [15, 30], [30, 45], [45, 60], [60, 75], [75, 105], [105, 120], [120, 135], [135, 150], [150, 165], [165, 180]]) {
  const n = rows.filter((r) => r.view >= lo && r.view < hi).length
  console.log(`  ${String(lo).padStart(3)}–${String(hi).padEnd(3)}° ${String(n).padStart(4)} pictures`)
}

const END_ON_BINS = [[0, 15], [15, 30], [30, 45], [45, 60], [135, 150], [150, 165], [165, 181]]
console.log(`\nEND-ON: knuckle line's picture angle vs its true rotation about the hand axis (errors in degrees)`)
console.log(`  -- perfect points (labels): only the camera geometry`)
for (const [lo, hi] of END_ON_BINS) summary(`view ${lo}–${hi}°, two knuckles`, rows.filter((r) => r.view >= lo && r.view < hi), 'labelLine')
console.log(`  -- the hand model's points (all found hands)`)
for (const [lo, hi] of END_ON_BINS) {
  const g = rows.filter((r) => r.score !== undefined && r.view >= lo && r.view < hi)
  summary(`view ${lo}–${hi}°, two knuckles`, g, 'modelLine', `  score median ${f1(median(g.map((r) => r.score)))}`)
  summary(`view ${lo}–${hi}°, line through 4 knuckles`, g, 'modelFit')
}
console.log(`  -- the hand model, hands pointing at the camera within 30°, by how closed the hand is`)
for (const [lo, hi, label] of [[0, 60, 'open'], [60, 120, 'half closed'], [120, 400, 'closed (fist-like)']]) {
  const g = rows.filter((r) => r.score !== undefined && r.view < 30 && r.curl >= lo && r.curl < hi)
  summary(`${label} (curl ${lo}–${hi === 400 ? '' : hi}°)`, g, 'modelLine')
}
console.log(`  -- the hand model, pointing at the camera within 30°, by the knuckle line's length in the picture`)
for (const [lo, hi] of [[0, 15], [15, 25], [25, 40], [40, 999]]) {
  const g = rows.filter((r) => r.score !== undefined && r.view < 30 && r.knucklePx >= lo && r.knucklePx < hi)
  summary(`knuckle line ${lo}–${hi === 999 ? '' : hi} px (of 224)`, g, 'modelLine')
}
console.log(`  -- the hand model, pointing at the camera within 30°, by the model's score`)
for (const [lo, hi] of [[0, 0.3], [0.3, 0.5], [0.5, 0.7], [0.7, 9]]) {
  const g = rows.filter((r) => r.score !== undefined && r.view < 30 && r.score >= lo && r.score < hi)
  summary(`score ${lo}–${hi === 9 ? '' : hi}`, g, 'modelLine')
}

console.log(`\nSIDE-ON: hand axis across the picture; reading from how short the knuckle line looks`)
console.log(`  (width at the start known exactly for each hand: optimistic)`)
const sideOn = (lo, hi) => rows.filter((r) => r.view >= lo && r.view <= hi)
for (const [lo, hi] of [[80, 100], [70, 110], [60, 120]]) {
  for (const [a, b, label, key, trueKey] of [
    [45, 90, 'side camera, turned 45–90° (end range)', 'SideOn', (r) => r.outOfPicture],
    [0, 45, 'camera in front, 45–90° from edge-on', 'EdgeOn', (r) => 90 - r.outOfPicture],
  ]) {
    const g = sideOn(lo, hi).filter((r) => r.outOfPicture >= a && r.outOfPicture < b)
    const err = (source) => g.map((r) => ({ e: r[`${source}${key}`] - trueKey(r) }))
    const lab = err('label').map((x) => x.e)
    const mod = g.filter((r) => r.score !== undefined).map((r) => r[`model${key}`] - trueKey(r))
    console.log(`  view ${lo}–${hi}°, ${label.padEnd(42)} n=${String(g.length).padStart(4)}  labels: median ${f1(median(lab.map(Math.abs)))}° under 9° ${pct(share(lab.map(Math.abs), (x) => x < 9))} | model: median ${f1(median(mod.map(Math.abs)))}° under 9° ${pct(share(mod.map(Math.abs), (x) => x < 9))}`)
  }
}

if (annoDir) {
  console.log(`\nWHOLE CHAIN, right hands pointing at the camera: app reading (knuckle line − ${KNUCKLE_LINE_OFFSET}°) vs the wrist's width line`)
  console.log(`  (wrist line from the MANO mesh, not measured on people; positive = supination for a right arm)`)
  for (const [lo, hi, closedOnly] of [[0, 15, false], [0, 20, false], [0, 30, false], [0, 30, true]]) {
    const g = rows.map((r, i) => [r, i]).filter(([r]) => r.view >= lo && r.view < hi && (!closedOnly || r.curl >= 120))
    const err = (key) => g.map(([r, i]) => {
      const verts = JSON.parse(readFileSync(join(annoDir, 'evaluation', 'anno', `${String(i).padStart(8, '0')}.json`), 'utf8')).verts
      const wristLine = wristLineRotation(result.data[i].xyz, verts)
      // Right arm: supination turns the line counter-clockwise as the camera sees it.
      const knuckleLine = t => -(wrap(t + r.rotation)) - KNUCKLE_LINE_OFFSET
      return wrap(knuckleLine(r[key]) - -wristLine)
    })
    for (const [name, key] of [['labels', 'labelLine'], ['model', 'modelLine']]) {
      const e = err(key)
      const a = e.map(Math.abs)
      console.log(`  view ${lo}–${hi}°${closedOnly ? ', closed hands' : ''}, ${name.padEnd(6)} n=${String(e.length).padStart(3)}  median ${f1(median(a))}°  under 9° ${pct(share(a, (x) => x < 9))}  bias ${f1(median(e))}°`)
    }
  }
}

if (jsonOut) writeFileSync(jsonOut, JSON.stringify(rows))
