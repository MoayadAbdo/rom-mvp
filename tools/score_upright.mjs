// Upright or sideways: does the way the hand points in the picture (fingers up vs across) change
// the finger bend error? FreiHAND, by how the hand points (wrist → middle knuckle) and by view.
// Usage: node tools/score_upright.mjs <handcrops3d result.json> <freihand-rtm handcrops result.json> <evaluation_K.json>
import { readFileSync } from 'node:fs'
import { JOINTS, jointRows, pictureNumber, trueBend } from './freihand_fingers.mjs'
const [mpPath, rtmPath, kPath] = process.argv.slice(2)
const mp = JSON.parse(readFileSync(mpPath, 'utf8')).data
const rtm = new Map(JSON.parse(readFileSync(rtmPath, 'utf8')).data.map((r) => [r.file, r]))
const K = JSON.parse(readFileSync(kPath, 'utf8'))
const median = (xs) => (xs.length ? [...xs].sort((a, b) => a - b)[xs.length >> 1] : NaN)
const under9 = (xs) => (xs.length ? `${Math.round((100 * xs.filter((x) => x < 9).length) / xs.length)}%` : '–')
/** 0° = fingers straight up in the picture, 90° = across, 180° = down. */
const pointing = (uv) => Math.abs((Math.atan2(uv[9][0] - uv[0][0], -(uv[9][1] - uv[0][1])) * 180) / Math.PI)
const rows = []
for (const item of mp) {
  const r = rtm.get(item.file)
  const dir = pointing(item.uv)
  const way = dir < 45 ? 'upright' : dir < 135 ? 'sideways' : 'pointing down'
  for (const row of jointRows(item, K[pictureNumber(item.file)], r?.foundHand ?? null)) {
    if (row.name.startsWith('thumb') || Math.abs(row.truth) < 30) continue
    const m3 = item.mpWorld ? Math.abs(trueBend(item.mpWorld, row.name, JOINTS[row.name])) : null
    rows.push({ ...row, way, m3, found: item.mpWorld !== null })
  }
}
const pics = (way) => new Set(rows.filter((r) => r.way === way).map((r) => r.file)).size
console.log('Bent finger joints (30°+): median error, share under 9° (joints)')
for (const [lo, hi, label] of [[0, 30, 'side-on'], [30, 60, 'half-turned'], [60, 91, 'palm-on']]) {
  console.log(`\n${label}`)
  for (const way of ['upright', 'sideways', 'pointing down']) {
    const xs = rows.filter((r) => r.way === way && r.view >= lo && r.view < hi)
    const flat = xs.filter((r) => r.model !== null).map((r) => Math.abs(r.model - r.truth))
    const w = xs.filter((r) => r.m3 !== null).map((r) => Math.abs(r.m3 - Math.abs(r.truth)))
    const found = xs.length ? Math.round((100 * xs.filter((r) => r.found).length) / xs.length) : 0
    console.log(`  ${way.padEnd(14)} RTMPose ${median(flat).toFixed(1)}° ${under9(flat).padEnd(4)} (${flat.length})  MediaPipe ${median(w).toFixed(1)}° ${under9(w).padEnd(4)} (${w.length}, found ${found}%)`)
  }
}
console.log(`\npictures: upright ${pics('upright')}, sideways ${pics('sideways')}, pointing down ${pics('pointing down')}`)
