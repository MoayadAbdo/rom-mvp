// The same FreiHAND pictures turned 90°: upright hands laid sideways, sideways hands stood up.
// MediaPipe's 3D finger bend error before and after, for the same joints, by view.
// Usage: node tools/score_turned.mjs <handcrops3d result.json> <handcrops3d turn=1 result.json> <freihand-rtm handcrops result.json> <evaluation_K.json>
import { readFileSync } from 'node:fs'
import { JOINTS, jointRows, pictureNumber, trueBend } from './freihand_fingers.mjs'
const [plainPath, turnedPath, rtmPath, kPath] = process.argv.slice(2)
const plain = JSON.parse(readFileSync(plainPath, 'utf8')).data
const turned = new Map(JSON.parse(readFileSync(turnedPath, 'utf8')).data.map((r) => [r.file, r]))
const rtm = new Map(JSON.parse(readFileSync(rtmPath, 'utf8')).data.map((r) => [r.file, r]))
const K = JSON.parse(readFileSync(kPath, 'utf8'))
const median = (xs) => (xs.length ? [...xs].sort((a, b) => a - b)[xs.length >> 1] : NaN)
const under9 = (xs) => (xs.length ? `${Math.round((100 * xs.filter((x) => x < 9).length) / xs.length)}%` : '–')
const pointing = (uv) => Math.abs((Math.atan2(uv[9][0] - uv[0][0], -(uv[9][1] - uv[0][1])) * 180) / Math.PI)
const rows = []
const pics = { upright: [0, 0, 0], sideways: [0, 0, 0] }
for (const item of plain) {
  const t = turned.get(item.file)
  const dir = pointing(item.uv)
  if (!t || dir >= 135) continue
  const way = dir < 45 ? 'upright' : 'sideways'
  pics[way][0]++
  if (item.mpWorld) pics[way][1]++
  if (t.mpWorld) pics[way][2]++
  for (const row of jointRows(item, K[pictureNumber(item.file)], rtm.get(item.file)?.foundHand ?? null)) {
    if (row.name.startsWith('thumb') || Math.abs(row.truth) < 30 || !item.mpWorld || !t.mpWorld) continue
    const err = (w) => Math.abs(Math.abs(trueBend(w, row.name, JOINTS[row.name])) - Math.abs(row.truth))
    rows.push({ way, view: row.view, before: err(item.mpWorld), after: err(t.mpWorld) })
  }
}
for (const way of ['upright', 'sideways']) {
  const [n, a, b] = pics[way]
  console.log(`${way} pictures: ${n}; hand found ${Math.round((100 * a) / n)}% as taken, ${Math.round((100 * b) / n)}% turned`)
}
console.log('\nBent finger joints (30°+), both found: median error, under 9°')
for (const [lo, hi, label] of [[0, 30, 'side-on'], [30, 60, 'half-turned'], [60, 91, 'palm-on']]) {
  for (const way of ['upright', 'sideways']) {
    const xs = rows.filter((r) => r.way === way && r.view >= lo && r.view < hi)
    const other = way === 'upright' ? 'sideways' : 'upright'
    const b = xs.map((r) => r.before), a = xs.map((r) => r.after)
    console.log(`  ${label.padEnd(12)} taken ${way.padEnd(9)} ${median(b).toFixed(1)}° ${under9(b).padEnd(4)} → turned ${other.padEnd(9)} ${median(a).toFixed(1)}° ${under9(a).padEnd(4)} (${xs.length})`)
  }
}
