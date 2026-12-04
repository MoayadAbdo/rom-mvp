// Which camera views give trustworthy finger and thumb bends? Uses FreiHAND's precise 3D labels.
// For each joint in each picture: the true bend (3D), the bend seen in the picture (labels), the
// model's bend, how far the joint's bend plane is turned from the picture plane (0° = seen exactly
// from the side), and whether another part of the hand hides the joint.
// - Fingers bend about the knuckle line (index → little knuckle): seen from the side when that line
//   points at the camera. The thumb bends across the palm: seen "from the side" when the palm faces it.
// - True MP bend = flexion only (about the knuckle line), as the goniometer on the back of the
//   finger reads it; the plain 3-point angle would add the sideways spread of the fingers.
// - Bends are signed: + toward the palm (flexion), − the other way. In the picture the sign comes
//   from which side of the hand faces the camera (as the app is told by the setup).
// Usage: node tools/score_finger_views.mjs <handcrops result.json> <evaluation_K.json> [--json out.json]
import { readFileSync, writeFileSync } from 'node:fs'
import { fmt, icc21, median, pct, share } from './agreement.mjs'
import { JOINTS, jointRows, pictureNumber } from './freihand_fingers.mjs'

const BINS = [0, 15, 30, 45, 60, 91]
/** The recommended setup for each finger: which side faces the camera (from this test). */
const SETUP_SIDE = { index: 'thumb', middle: 'thumb', ring: 'little', little: 'little' }

function summary(rows) {
  const geometry = rows.map((r) => Math.abs(r.picture - r.truth))
  const vs3d = rows.map((r) => Math.abs(r.model - r.truth))
  return {
    n: rows.length,
    geometry: median(geometry),
    pictureUnder9: share(geometry, (x) => x < 9),
    modelVsPicture: median(rows.map((r) => Math.abs(r.modelTurn - r.pictureTurn))),
    modelVs3d: median(vs3d),
    under9: share(vs3d, (x) => x < 9),
    bias: median(rows.map((r) => r.model - r.truth)),
    icc: icc21(rows.map((r) => [r.model, r.truth])),
  }
}

const line = (label, s) =>
  `  ${label.padEnd(30)} n ${String(s.n).padStart(4)} | picture vs 3D ${fmt(s.geometry).padStart(5)}° (${pct(s.pictureUnder9).padStart(4)} <9°) | model vs picture ${fmt(s.modelVsPicture).padStart(5)}° | model vs 3D ${fmt(s.modelVs3d).padStart(5)}°, ${pct(s.under9).padStart(4)} <9°, bias ${fmt(s.bias).padStart(5)}°, ICC ${fmt(s.icc, 2)}`

const [path, kPath, ...rest] = process.argv.slice(2)
const result = JSON.parse(readFileSync(path, 'utf8'))
if (result.error) throw new Error(result.error)
const Ks = JSON.parse(readFileSync(kPath, 'utf8'))
const all = result.data.flatMap((item, n) =>
  item.foundHand ? jointRows(item, Ks[pictureNumber(item.file)], item.foundHand).map((r) => ({ ...r, n })) : [],
)
const out = {}
console.log(`== ${result.model}: ${new Set(all.map((r) => r.n)).size} pictures`)
for (const name of Object.keys(JOINTS)) {
  const rows = all.filter((r) => r.name === name)
  const t = rows.map((r) => r.truth).sort((a, b) => a - b)
  const q = (p) => fmt(t[Math.floor(p * t.length)])
  console.log(`\n${name}  (true bend 5/50/95th: ${q(0.05)} / ${q(0.5)} / ${q(0.95)}°; hidden in ${pct(share(rows, (r) => r.hidden))})`)
  out[name] = { all: summary(rows), byView: [], groups: {} }
  console.log(line('all views', out[name].all))
  for (let i = 0; i < BINS.length - 1; i++) {
    const s = summary(rows.filter((r) => r.view >= BINS[i] && r.view < BINS[i + 1]))
    out[name].byView.push({ from: BINS[i], to: BINS[i + 1], ...s })
    console.log(line(`seen ${BINS[i]}-${Math.min(90, BINS[i + 1])}° off side`, s))
  }
  const good = rows.filter((r) => r.view < 30)
  const thumb = name.startsWith('thumb')
  // The recommended setup: within 30° of side-on (palm-on for the thumb), from the setup's side.
  const setup = thumb ? good : good.filter((r) => r.fromIndexSide === (SETUP_SIDE[r.finger] === 'thumb'))
  const groups = {
    '<30°, not hidden': good.filter((r) => !r.hidden),
    '<30°, hidden': good.filter((r) => r.hidden),
    '<30°, bent under 30°': good.filter((r) => Math.abs(r.truth) < 30),
    '<30°, bent 60° or more': good.filter((r) => r.truth >= 60),
    'setup': setup,
    'setup, score ≥ 0.5': setup.filter((r) => r.score >= 0.5),
  }
  if (!thumb) {
    groups['<30°, from the thumb side'] = good.filter((r) => r.fromIndexSide)
    groups['<30°, from the little side'] = good.filter((r) => !r.fromIndexSide)
  }
  for (const [label, g] of Object.entries(groups)) {
    out[name].groups[label] = summary(g)
    console.log(line(label, out[name].groups[label]))
  }
}
const jsonAt = rest.indexOf('--json')
if (jsonAt >= 0) writeFileSync(rest[jsonAt + 1], JSON.stringify({ model: result.model, joints: out, rows: all }))
