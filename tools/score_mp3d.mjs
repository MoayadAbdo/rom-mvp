// Can MediaPipe's 3D hand points (its depth guess) read finger bends that point at the camera?
// FreiHAND: true 3D bends against bends from MediaPipe's world points and from its picture points
// with z, by how the hand faces the camera; RTMPose's flat 2D reading for comparison.
// Usage: node tools/score_mp3d.mjs <handcrops3d result.json> <freihand-rtm handcrops result.json> <evaluation_K.json>
import { readFileSync } from 'node:fs'
import { JOINTS, jointRows, pictureNumber, trueBend } from './freihand_fingers.mjs'
const [mpPath, rtmPath, kPath] = process.argv.slice(2)
const mp = JSON.parse(readFileSync(mpPath, 'utf8')).data
const rtm = new Map(JSON.parse(readFileSync(rtmPath, 'utf8')).data.map((r) => [r.file, r]))
const K = JSON.parse(readFileSync(kPath, 'utf8'))
const median = (xs) => (xs.length ? [...xs].sort((a, b) => a - b)[xs.length >> 1] : NaN)
const under9 = (xs) => (xs.length ? `${Math.round((100 * xs.filter((x) => x < 9).length) / xs.length)}%` : '–')
const rows = []
let found = 0
for (const item of mp) {
  if (item.mpWorld) found++
  const r = rtm.get(item.file)
  for (const row of jointRows(item, K[pictureNumber(item.file)], r?.foundHand ?? null)) {
    if (row.name.startsWith('thumb')) continue
    const idx = JOINTS[row.name]
    const m3 = item.mpWorld ? Math.abs(trueBend(item.mpWorld, row.name, idx)) : null
    const mz = item.mpPicture ? Math.abs(trueBend(item.mpPicture, row.name, idx)) : null
    rows.push({ ...row, truthAbs: Math.abs(row.truth), m3, mz })
  }
}
console.log(`MediaPipe found the hand in ${found}/${mp.length} pictures`)
const bins = [0, 30, 60, 91]
for (const bent of [true, false]) {
  console.log(bent ? '\nBent finger joints (true bend 30°+): median error, under 9°' : '\nStraighter finger joints (under 30°)')
  console.log('  how the hand faces the camera     | RTMPose flat 2D      | MediaPipe 3D (world) | MediaPipe picture + z')
  for (let i = 0; i < bins.length - 1; i++) {
    const xs = rows.filter((r) => r.view >= bins[i] && r.view < bins[i + 1] && (bent ? r.truthAbs >= 30 : r.truthAbs < 30))
    const err = (f) => xs.map(f).filter((v) => v !== null && Number.isFinite(v))
    const flat = err((r) => (r.model === null ? null : Math.abs(r.model - r.truth)))
    const w = err((r) => (r.m3 === null ? null : Math.abs(r.m3 - r.truthAbs)))
    const z = err((r) => (r.mz === null ? null : Math.abs(r.mz - r.truthAbs)))
    const label = ['side-on (0–30° turned)', 'half-turned (30–60°)', 'palm or back on (60–90°)'][i]
    console.log(`  ${label.padEnd(33)} | ${median(flat).toFixed(1)}° ${under9(flat).padEnd(4)} (${flat.length}) | ${median(w).toFixed(1)}° ${under9(w).padEnd(4)} (${w.length}) | ${median(z).toFixed(1)}° ${under9(z)}`)
  }
}
