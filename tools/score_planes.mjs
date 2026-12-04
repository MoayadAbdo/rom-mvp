// Scores the shoulder movements that need a direction or a rotation on labeled COCO people:
// the app's own angle code runs on the model's points and on the human-labeled points.
// Usage: (cd web && npx tsc -p tsconfig.test.json) && node tools/score_planes.mjs <result.json> [...]
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const planes = require('../web/build-tests/features/shoulder/shoulderPlanes.js')
const { shoulderAbduction2D, shoulderRaise2D } = require('../web/build-tests/features/shoulder/shoulderAngle.js')
const { facingSign, nearSide } = require('../web/build-tests/features/body/nearSide.js')
const { MIN_VISIBILITY } = require('../web/build-tests/thresholds.js')
const { MOVEMENTS } = require('../web/build-tests/features/movements/catalog.js')

const ANGLE = {
  extension: planes.shoulderExtension2D,
  adduction: planes.shoulderAdduction2D,
  rotation: planes.shoulderExternalRotation2D,
  abduction: shoulderAbduction2D,
  flexion: shoulderRaise2D,
  // The earlier way, for comparison: same-side shoulder→hip line as 0°.
  'abduction (same-side line)': shoulderRaise2D,
}
// The app's movement for each kind: its points must be seen for a reading.
const SPEC = {
  extension: 'shoulder-extension',
  adduction: 'shoulder-adduction',
  rotation: 'shoulder-external-rotation',
  abduction: 'shoulder-abduction',
  flexion: 'shoulder-flexion',
  'abduction (same-side line)': 'shoulder-abduction',
}
// COCO point → MediaPipe point number (the app's numbering).
const COCO_TO_APP = { 0: 0, 5: 11, 6: 12, 7: 13, 8: 14, 9: 15, 10: 16, 11: 23, 12: 24 }
const USED = { left: [11, 23], right: [12, 24] } // shoulder, hip
const MATCH = 0.5

const blank = () => Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0, visibility: 0 }))
const median = (xs) => [...xs].sort((a, b) => a - b)[xs.length >> 1]
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length
const pct = (xs, f) => `${Math.round((100 * xs.filter(f).length) / xs.length)}%`

/** Labeled COCO points as the app's picture points, inside the crop. */
function labeled(row) {
  const [cx, cy, w, h] = row.crop
  const image = blank()
  for (const [coco, app] of Object.entries(COCO_TO_APP)) {
    const k = row.keypoints.slice(3 * coco, 3 * coco + 3)
    image[app] = { x: (k[0] - cx) / w, y: (k[1] - cy) / h, z: 0, visibility: k[2] > 0 ? 1 : 0 }
  }
  return image
}

function found(row) {
  const [, , w, h] = row.crop
  return row.found.map(([x, y, v]) => ({ x: x / w, y: y / h, z: 0, visibility: v }))
}

/** One arm: the label, the model's reading (null = the app wouldn't measure), and why not. */
function score(row) {
  const aspect = row.crop[2] / row.crop[3]
  const truth = labeled(row)
  const label = ANGLE[row.kind](truth, row.side, aspect)
  const out = { key: `${row.file}-${row.crop.join('_')}-${row.side}-${row.kind}`, kind: row.kind, label, near: nearSide(truth, aspect) === row.side }
  if (!row.found) return { ...out, missed: 'no person' }
  const image = found(row)
  const s = USED[row.side][0]
  const hip = USED[row.side][1]
  const torso = Math.hypot((truth[s].x - truth[hip].x) * aspect, truth[s].y - truth[hip].y)
  if (Math.hypot((image[s].x - truth[s].x) * aspect, image[s].y - truth[s].y) > MATCH * torso) return { ...out, missed: 'other person' }
  if (MOVEMENTS[SPEC[row.kind]].measured(row.side).some((i) => image[i].visibility < MIN_VISIBILITY)) return { ...out, missed: 'arm not seen' }
  const reading = ANGLE[row.kind](image, row.side, aspect)
  if (!Number.isFinite(reading)) return { ...out, missed: 'facing unknown' }
  return { ...out, reading, error: Math.abs(reading - label), facingOk: facingSign(image, aspect) === facingSign(truth, aspect) }
}

function summary(arms, title) {
  const done = arms.filter((a) => a.error !== undefined)
  if (!done.length) return console.log(`  ${title}: nothing measured`)
  const e = done.map((a) => a.error)
  const signed = done.filter((a) => Math.abs(a.label) >= 10)
  const signOk = signed.length ? pct(signed, (a) => Math.sign(a.reading) === Math.sign(a.label)) : '–'
  console.log(
    `  ${title.padEnd(34)} measured ${String(done.length).padStart(3)}/${String(arms.length).padEnd(3)} ` +
      `median ${median(e).toFixed(1)}°  mean ${mean(e).toFixed(1)}°  ≤5° ${pct(e, (x) => x <= 5)}  ≤10° ${pct(e, (x) => x <= 10)}  ` +
      `right direction ${signOk}${signed.length ? ` of ${signed.length}` : ''}`,
  )
}

const RANGES = {
  extension: [['arm in front (−60..−10°)', -60, -10], ['near 0 (−10..10°)', -10, 10], ['backward (10..90°)', 10, 91]],
  adduction: [['arm out (−60..−10°)', -60, -10], ['near 0 (−10..10°)', -10, 10], ['across (10..80°)', 10, 81]],
  rotation: [['turned down (< 0°)', -180, 0], ['turned up (≥ 0°)', 0, 181]],
  abduction: [['0–30°', 0, 30], ['30–90°', 30, 90], ['90–180°', 90, 181]],
  flexion: [['0–30°', 0, 30], ['30–90°', 30, 90], ['90–180°', 90, 181]],
  'abduction (same-side line)': [['0–30°', 0, 30], ['30–90°', 30, 90], ['90–180°', 90, 181]],
}

for (const path of process.argv.slice(2)) {
  const result = JSON.parse(readFileSync(path, 'utf8'))
  // Side-raise rows are scored both ways, so the two 0° lines can be compared on the same arms.
  const rows = result.data.flatMap((r) => (r.kind === 'abduction' ? [r, { ...r, kind: 'abduction (same-side line)' }] : [r]))
  const arms = rows.map(score)
  console.log(`\n== ${result.model} (${path.split('/').pop()})`)
  for (const kind of Object.keys(ANGLE)) {
    const mine = arms.filter((a) => a.kind === kind)
    if (!mine.length) continue
    // Side views only measure the arm toward the camera; adduction is seen from the front.
    const front = kind === 'adduction' || kind.startsWith('abduction')
    const usable = front ? mine : mine.filter((a) => a.near)
    console.log(`${kind}: ${usable.length} arms${front ? '' : ` toward the camera (of ${mine.length})`}`)
    summary(usable, 'all')
    for (const [title, lo, hi] of RANGES[kind]) summary(usable.filter((a) => a.label >= lo && a.label < hi), title)
    const missed = usable.filter((a) => a.missed).map((a) => a.missed)
    const counts = {}
    for (const m of missed) counts[m] = (counts[m] ?? 0) + 1
    if (missed.length) console.log(`  not measured: ${Object.entries(counts).map(([k, n]) => `${k} ${n}`).join(', ')}`)
    const facing = usable.filter((a) => a.facingOk !== undefined)
    if (!front && facing.length) console.log(`  facing told right: ${pct(facing, (a) => a.facingOk)}`)
  }
}
