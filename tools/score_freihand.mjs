// Scores hand models on FreiHAND test pictures (precise 3D labels, projected to the picture):
// the middle-finger bone's direction (what the wrist angle uses) and each finger joint's bend.
// Usage: node tools/score_freihand.mjs <handcrops result.json> [...]
import { readFileSync } from 'node:fs'

const JOINTS = {
  'thumb MP': [1, 2, 3], 'thumb IP': [2, 3, 4],
  'index MP': [0, 5, 6], 'index PIP': [5, 6, 7], 'index DIP': [6, 7, 8],
  'middle MP': [0, 9, 10], 'middle PIP': [9, 10, 11], 'middle DIP': [10, 11, 12],
  'ring MP': [0, 13, 14], 'ring PIP': [13, 14, 15], 'ring DIP': [14, 15, 16],
  'little MP': [0, 17, 18], 'little PIP': [17, 18, 19], 'little DIP': [18, 19, 20],
}
// Non-finite values (two points on the same spot) would break the sort; they're counted as misses.
const finite = (xs) => xs.filter(Number.isFinite)
const median = (xs) => { const f = finite(xs).sort((a, b) => a - b); return f[f.length >> 1] }
const pct = (xs, f) => `${Math.round((100 * finite(xs).filter(f).length) / xs.length)}%`
const sub = (a, b) => a.map((v, i) => v - b[i])
const angleBetween = (u, v) => {
  const dot = u.reduce((s, x, i) => s + x * v[i], 0)
  return (Math.acos(Math.max(-1, Math.min(1, dot / (Math.hypot(...u) * Math.hypot(...v))))) * 180) / Math.PI
}
/** Bend at the middle point: 0 = straight. */
const bend = (p, [a, b, c]) => angleBetween(sub(p[b], p[a]), sub(p[c], p[b]))

for (const path of process.argv.slice(2)) {
  const result = JSON.parse(readFileSync(path, 'utf8'))
  if (result.error) throw new Error(result.error)
  const rows = result.data.filter((r) => r.foundHand)
  const bone = rows.map((r) => angleBetween(sub(r.foundHand[9].slice(0, 2), r.foundHand[0].slice(0, 2)), sub(r.uv[9], r.uv[0])))
  console.log(`\n== ${result.model}: hand found in ${rows.length}/${result.data.length} pictures`)
  console.log(`  middle-finger bone direction: median ${median(bone).toFixed(1)}°, under 5° ${pct(bone, (x) => x < 5)}, under 9° ${pct(bone, (x) => x < 9)}`)
  for (const [name, idx] of Object.entries(JOINTS)) {
    const vs2d = rows.map((r) => Math.abs(bend(r.foundHand.map((p) => p.slice(0, 2)), idx) - bend(r.uv, idx)))
    const vs3d = rows.map((r) => Math.abs(bend(r.foundHand.map((p) => p.slice(0, 2)), idx) - bend(r.xyz, idx)))
    console.log(`  ${name.padEnd(11)} vs picture labels: median ${median(vs2d).toFixed(1)}° under 9° ${pct(vs2d, (x) => x < 9)} | vs true 3D bend: median ${median(vs3d).toFixed(1)}° under 9° ${pct(vs3d, (x) => x < 9)}`)
  }
}
