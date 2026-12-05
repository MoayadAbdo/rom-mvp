// Side-on hands: each finger joint's bend error when the finger is nearest the camera vs behind
// another finger, by joint (MCP, PIP, DIP). FreiHAND, MediaPipe 3D and RTMPose flat 2D.
// Usage: node tools/score_behind.mjs <handcrops3d result.json> <freihand-rtm handcrops result.json> <evaluation_K.json>
import { readFileSync } from 'node:fs'
import { JOINTS, jointRows, pictureBend, pictureNumber, trueBend } from './freihand_fingers.mjs'
const [mpPath, rtmPath, kPath] = process.argv.slice(2)
const mp = JSON.parse(readFileSync(mpPath, 'utf8')).data
const rtm = new Map(JSON.parse(readFileSync(rtmPath, 'utf8')).data.map((r) => [r.file, r]))
const K = JSON.parse(readFileSync(kPath, 'utf8'))
const median = (xs) => (xs.length ? [...xs].sort((a, b) => a - b)[xs.length >> 1] : NaN)
const under9 = (xs) => (xs.length ? `${Math.round((100 * xs.filter((x) => x < 9).length) / xs.length)}%` : '–')
const rows = []
for (const item of mp) {
  for (const row of jointRows(item, K[pictureNumber(item.file)], rtm.get(item.file)?.foundHand ?? null)) {
    if (row.name.startsWith('thumb') || row.view >= 30 || Math.abs(row.truth) < 30) continue
    const [finger, joint] = row.name.split(' ')
    const near = row.fromIndexSide ? finger === 'index' : finger === 'little'
    const next = row.fromIndexSide ? finger === 'middle' : finger === 'ring'
    const place = near ? 'nearest' : next ? 'behind one finger' : 'behind two'
    const m3 = item.mpWorld ? Math.abs(Math.abs(trueBend(item.mpWorld, row.name, JOINTS[row.name])) - Math.abs(row.truth)) : null
    const flat = row.model === null ? null : Math.abs(row.model - row.truth)
    const mp2 = item.mpPicture ? Math.abs(pictureBend(item.mpPicture.map(([x, y]) => [x, y]), row.name, JOINTS[row.name], row.fromIndexSide) - row.truth) : null
    rows.push({ joint, place, m3, flat, mp2 })
  }
}
console.log('Side-on, bent joints (30°+): median error, under 9° (joints)')
for (const joint of [...new Set(rows.map((r) => r.joint))]) {
  for (const place of ['nearest', 'behind one finger', 'behind two']) {
    const xs = rows.filter((r) => r.joint === joint && r.place === place)
    const m = xs.map((r) => r.m3).filter((v) => v !== null), f = xs.map((r) => r.flat).filter((v) => v !== null), z = xs.map((r) => r.mp2).filter((v) => v !== null)
    console.log(`  ${joint.padEnd(4)} ${place.padEnd(18)} MediaPipe 3D ${median(m).toFixed(1)}° ${under9(m).padEnd(4)}  MediaPipe flat (app) ${median(z).toFixed(1)}° ${under9(z).padEnd(4)}  RTMPose ${median(f).toFixed(1)}° ${under9(f).padEnd(4)} (${xs.length})`)
  }
}
