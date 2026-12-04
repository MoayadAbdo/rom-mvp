// Finger and thumb joint bends on COCO-WholeBody val hands (rough human labels, small in-the-wild
// hands): the hand model's picture bend against the labeled points' picture bend, for every joint
// whose three points are labeled. Picture against picture, so no 3D truth and no camera-view check:
// this only says how well the model follows the fingers in everyday photos.
// Usage: node tools/score_finger_coco.mjs <hands result.json> (harness mode "hands")
import { readFileSync } from 'node:fs'
import { fmt, median, pct, share } from './agreement.mjs'
import { JOINTS, jointTurn } from './freihand_fingers.mjs'

const result = JSON.parse(readFileSync(process.argv[2], 'utf8'))
if (result.error) throw new Error(result.error)
const hands = result.data.filter((r) => r.foundHand && r.hand)
const sizes = []
const rows = []
for (const r of hands) {
  const [cx, cy] = r.crop
  const label = Array.from({ length: 21 }, (_, i) => [r.hand[3 * i] - cx, r.hand[3 * i + 1] - cy, r.hand[3 * i + 2]])
  const found = r.foundHand.map(([x, y, s]) => [x, y, s])
  const size = Math.max(r.handBox[2], r.handBox[3])
  // A hand found far from the labeled one is another hand (or a miss): left out, as in score_hands.mjs.
  if (Math.hypot(found[9][0] - label[9][0], found[9][1] - label[9][1]) / size > 0.5) continue
  sizes.push(size)
  for (const [name, idx] of Object.entries(JOINTS)) {
    if (idx.some((i) => !(label[i][2] > 0))) continue
    const error = Math.abs(jointTurn(found, idx) - jointTurn(label, idx))
    rows.push({ name, error, size, score: Math.min(...idx.map((i) => found[i][2])) })
  }
}
console.log(`== ${result.model}: ${sizes.length} hands (box median ${fmt(median(sizes), 0)} px)`)
for (const name of Object.keys(JOINTS)) {
  const g = rows.filter((r) => r.name === name)
  const big = g.filter((r) => r.size >= 100)
  const e = g.map((r) => r.error)
  console.log(
    `  ${name.padEnd(11)} n ${String(g.length).padStart(3)} | median ${fmt(median(e)).padStart(5)}°, under 9° ${pct(share(e, (x) => x < 9)).padStart(4)} | hands ≥100 px: n ${String(big.length).padStart(3)}, ${fmt(median(big.map((r) => r.error)))}°`,
  )
}
const all = rows.map((r) => r.error)
console.log(`  all joints  n ${all.length} | median ${fmt(median(all))}°, under 9° ${pct(share(all, (x) => x < 9))}`)
