// Forearm rotation on real photos (COCO-WholeBody val arms whose forearm points roughly at or away
// from the camera). Compares hand boxes: the end-on box (shoulder and wrist), the wrist movements'
// box (elbow and wrist), and the labeled hand box (best case). Labels are rough, so the knuckle-line
// angle against them is an upper bound on the error.
// Usage: node tools/score_forearm_coco.mjs <hands result.json> [...]
import { readFileSync } from 'node:fs'

const ARM = { left: { wrist: 15, cocoWrist: 9 }, right: { wrist: 16, cocoWrist: 10 } }
const KNUCKLES = [5, 9, 17]
const MIN_SCORE = 0.3
const REACH = 0.35

const median = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : NaN }
const pct = (n, of) => (of ? `${Math.round((100 * n) / of)}%` : '–')
const deg = (r) => (r * 180) / Math.PI
const wrap = (d) => ((((d + 180) % 360) + 360) % 360) - 180
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
/** Picture angle of the knuckle line (little → index knuckle) from straight up. */
const knuckleAngle = (little, index) => deg(Math.atan2(index[0] - little[0], -(index[1] - little[1])))

for (const path of process.argv.slice(2)) {
  const result = JSON.parse(readFileSync(path, 'utf8'))
  if (result.error) throw new Error(result.error)
  const rows = result.data
  let bodyFound = 0, handFound = 0, onArm = 0
  const errors = []
  const endOnErrors = []
  for (const r of rows) {
    if (!r.found) continue
    bodyFound++
    const [cx, cy] = r.crop
    const hand = Array.from({ length: 21 }, (_, j) => [r.hand[3 * j] - cx, r.hand[3 * j + 1] - cy])
    const found = r.foundHand
    if (!found || !KNUCKLES.every((k) => found[k][2] >= MIN_SCORE)) continue
    handFound++
    const a = ARM[r.side]
    const wrist = r.found[a.wrist]
    const shoulder = r.found[r.side === 'left' ? 11 : 12]
    if (dist(found[0], wrist) > REACH * dist(shoulder, wrist)) continue
    onArm++
    const e = Math.abs(wrap(knuckleAngle(found[17], found[5]) - knuckleAngle(hand[17], hand[5])))
    errors.push(e)
    // Hands that look end-on by their labels (bone short next to the knuckle line).
    if (dist(hand[0], hand[9]) < dist(hand[5], hand[17])) endOnErrors.push(e)
  }
  const n = rows.length
  const under9 = (xs) => pct(xs.filter((x) => x < 9).length, xs.length)
  console.log(`== ${result.model}: ${n} arms`)
  console.log(`  body found ${pct(bodyFound, n)}, hand found (knuckles scored ≥ ${MIN_SCORE}) ${pct(handFound, n)}, and on the arm's wrist ${pct(onArm, n)}`)
  console.log(`  knuckle line vs rough labels: all ${errors.length}: median ${median(errors).toFixed(1)}°, under 9° ${under9(errors)}, over 30° ${pct(errors.filter((x) => x > 30).length, errors.length)}`)
  console.log(`  hands end-on by their labels ${endOnErrors.length}: median ${median(endOnErrors).toFixed(1)}°, under 9° ${under9(endOnErrors)}`)
}
