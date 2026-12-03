// Scores the wrist angle on labeled COCO-WholeBody hands: the app's own angle code runs on the
// models' points (body elbow and wrist, hand wrist and knuckles) and on the human labels.
// Usage: (cd web && npx tsc -p tsconfig.test.json) && node tools/score_hands.mjs <hands result.json> [...]
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const { wristAngle2D, littleFingerSide } = require('../web/build-tests/features/wrist/wristAngle.js')
const { MIN_VISIBILITY } = require('../web/build-tests/thresholds.js')

const BODY = { left: { elbow: 13, wrist: 15, cocoElbow: 7, cocoWrist: 9 }, right: { elbow: 14, wrist: 16, cocoElbow: 8, cocoWrist: 10 } }
const median = (xs) => [...xs].sort((a, b) => a - b)[xs.length >> 1]
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length
const pct = (xs, f) => `${Math.round((100 * xs.filter(f).length) / xs.length)}%`
const angleOf = (elbow, wrist, hand) => wristAngle2D(elbow, wrist, hand[0], hand[9], littleFingerSide(hand[5], hand[17]))

function score(row) {
  const [cx, cy] = row.crop
  const b = BODY[row.side]
  const p = (arr, i, stride = 3, dx = cx, dy = cy) => ({ x: arr[stride * i] - dx, y: arr[stride * i + 1] - dy })
  const labelHand = Array.from({ length: 21 }, (_, i) => p(row.hand, i))
  const label = angleOf(p(row.keypoints, b.cocoElbow), p(row.keypoints, b.cocoWrist), labelHand)
  const size = Math.max(row.handBox[2], row.handBox[3])
  const out = { label, size }
  if (!row.found) return { ...out, missed: 'no person' }
  const seen = row.found[b.elbow][2] >= MIN_VISIBILITY && row.found[b.wrist][2] >= MIN_VISIBILITY
  if (!seen) return { ...out, missed: 'arm not seen' }
  if (!row.foundHand) return { ...out, missed: 'no hand found' }
  const at = (i) => ({ x: row.found[i][0], y: row.found[i][1] })
  const hand = row.foundHand.map(([x, y]) => ({ x, y }))
  // A hand found far from the labeled one is another hand (or a miss).
  const knuckleError = Math.hypot(hand[9].x - labelHand[9].x, hand[9].y - labelHand[9].y) / size
  if (knuckleError > 0.5) return { ...out, missed: 'wrong hand', knuckleError }
  const reading = angleOf(at(b.elbow), at(b.wrist), hand)
  // The same with the labeled forearm: how much of the error is the hand model's alone.
  const handOnly = angleOf(p(row.keypoints, b.cocoElbow), p(row.keypoints, b.cocoWrist), hand)
  return { ...out, reading, error: Math.abs(reading - label), handOnlyError: Math.abs(handOnly - label), knuckleError }
}

function summary(arms, title) {
  const done = arms.filter((a) => a.error !== undefined)
  if (!done.length) return console.log(`  ${title}: nothing measured`)
  const e = done.map((a) => a.error)
  const signed = done.filter((a) => Math.abs(a.label) >= 10)
  console.log(
    `  ${title.padEnd(22)} measured ${String(done.length).padStart(3)}/${String(arms.length).padEnd(3)} median ${median(e).toFixed(1)}°  mean ${mean(e).toFixed(1)}°  ` +
      `≤5° ${pct(e, (x) => x <= 5)}  ≤9° ${pct(e, (x) => x < 9)}  right direction ${signed.length ? pct(signed, (a) => Math.sign(a.reading) === Math.sign(a.label)) : '–'}  ` +
      `| hand model alone ${median(done.map((a) => a.handOnlyError)).toFixed(1)}°  knuckle off by ${Math.round(100 * median(done.map((a) => a.knuckleError)))}% of hand size`,
  )
}

for (const path of process.argv.slice(2)) {
  const result = JSON.parse(readFileSync(path, 'utf8'))
  if (result.error) throw new Error(result.error)
  const arms = result.data.map(score)
  console.log(`\n== ${result.model} (${path.split('/').pop()})`)
  summary(arms, 'all hands')
  for (const [title, lo, hi] of [['hand 60–80 px', 60, 80], ['hand 80–120 px', 80, 120], ['hand 120+ px', 120, 1e9]]) {
    summary(arms.filter((a) => a.size >= lo && a.size < hi), title)
  }
  const counts = {}
  for (const a of arms.filter((x) => x.missed)) counts[a.missed] = (counts[a.missed] ?? 0) + 1
  console.log(`  not measured: ${Object.entries(counts).map(([k, n]) => `${k} ${n}`).join(', ') || 'none'}`)
}
