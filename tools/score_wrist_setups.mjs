// Scores each wrist setup on labeled COCO-WholeBody hands whose labeled pose fits that setup
// (forearm upright or level, hand edge-on or flat to the camera). Runs the app's own movement code
// (angle, points seen, position rules) on the models' points and on the labels.
// Usage: (cd web && npx tsc -p tsconfig.test.json) && node tools/score_wrist_setups.mjs <hands result.json>
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const { movementSpec } = require('../web/build-tests/features/movements/catalog.js')
const { MIN_VISIBILITY } = require('../web/build-tests/thresholds.js')
const { HAND_BASE, HAND_MIN_SCORE } = require('../web/build-tests/features/wrist/handIndex.js')

const COCO_TO_APP = { 0: 0, 5: 11, 6: 12, 7: 13, 8: 14, 9: 15, 10: 16, 11: 23, 12: 24 }
const median = (xs) => [...xs].sort((a, b) => a - b)[xs.length >> 1]
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length
const pct = (xs, f) => (xs.length ? `${Math.round((100 * xs.filter(f).length) / xs.length)}%` : '–')

const SETUPS = [
  ['upright, flexion/extension', 'upright', 'wrist-flexion'],
  ['upright, deviation', 'upright', 'wrist-ulnar-deviation'],
  ['table, flexion/extension', 'table', 'wrist-flexion'],
  ['table, deviation', 'table', 'wrist-ulnar-deviation'],
]

/** Labeled points as the app's 54-point list (body 33 + hand 21), 0–1 inside the crop. */
function labeled(row) {
  const [cx, cy, w, h] = row.crop
  const image = Array.from({ length: 54 }, () => ({ x: 0, y: 0, z: 0, visibility: 0 }))
  for (const [coco, app] of Object.entries(COCO_TO_APP)) {
    const k = row.keypoints.slice(3 * coco, 3 * coco + 3)
    image[app] = { x: (k[0] - cx) / w, y: (k[1] - cy) / h, z: 0, visibility: k[2] > 0 ? 1 : 0 }
  }
  for (let j = 0; j < 21; j++) {
    const k = row.hand.slice(3 * j, 3 * j + 3)
    image[HAND_BASE + j] = { x: (k[0] - cx) / w, y: (k[1] - cy) / h, z: 0, visibility: k[2] > 0 ? 1 : 0 }
  }
  return image
}

/** The models' points the way the app builds them (hand scores rescaled to the body's threshold). */
function found(row) {
  const [, , w, h] = row.crop
  const body = row.found.map(([x, y, v]) => ({ x: x / w, y: y / h, z: 0, visibility: v }))
  const hand = row.foundHand.map(([x, y, s]) => ({ x: x / w, y: y / h, z: 0, visibility: Math.min(1, (s / HAND_MIN_SCORE) * MIN_VISIBILITY) }))
  return [...body.slice(0, 33), ...hand]
}

const result = JSON.parse(readFileSync(process.argv[2], 'utf8'))
const rows = result.data.filter((r) => r.found && r.foundHand)
console.log(`== ${result.model}: ${rows.length} hands with body and hand found`)
for (const [title, setup, id] of SETUPS) {
  const spec = movementSpec(id, setup)
  const out = []
  for (const row of rows) {
    const aspect = row.crop[2] / row.crop[3]
    const truth = labeled(row)
    // Only hands whose labeled pose fits this setup's position rules.
    if (!spec.positions.every((r) => r.ok(truth, row.side, aspect))) continue
    const image = found(row)
    const seen = spec.measured(row.side).every((i) => image[i].visibility >= MIN_VISIBILITY)
    const rulesOk = spec.positions.every((r) => r.ok(image, row.side, aspect))
    const label = spec.angle(truth, row.side, aspect)
    const reading = spec.angle(image, row.side, aspect)
    out.push({ seen, rulesOk, error: Math.abs(reading - label), size: Math.max(row.handBox[2], row.handBox[3]) })
  }
  const measured = out.filter((o) => o.seen && o.rulesOk)
  const e = measured.map((o) => o.error)
  console.log(
    `  ${title.padEnd(28)} ${String(out.length).padStart(3)} labeled hands fit | model agrees on the position ${pct(out, (o) => o.rulesOk)}, points seen ${pct(out, (o) => o.seen)}` +
      (e.length ? ` | measured ${e.length}: median ${median(e).toFixed(1)}°, mean ${mean(e).toFixed(1)}°, under 9° ${pct(e, (x) => x < 9)}` : ''),
  )
}
