// Replays still-hand clips (FreiHAND pictures as shaky 30 fps video, the hand model following the
// hand) through the app's own forearm movement code and hold rule. Every clip runs twice (two 6 s
// halves with different shake) to see how well a reading repeats. Truth = the knuckle line's true
// rotation from the precise 3D labels, on the app's scale (its tilt correction included).
// The shake turns the picture a little; that turn is put back, since a real camera stands still.
// Usage: (cd web && npx tsc -p tsconfig.test.json) && node tools/replay_forearm.mjs <handclips result.json> [...]
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { icc21, pictureAngle, truth, wrap } from './forearm_truth.mjs'

const require = createRequire(import.meta.url)
const { MOVEMENTS } = require('../web/build-tests/features/movements/catalog.js')
const { RomSession } = require('../web/build-tests/features/rom/RomSession.js')
const { MIN_VISIBILITY } = require('../web/build-tests/thresholds.js')
const { END_ON_MIN_SCORE } = require('../web/build-tests/features/wrist/handIndex.js')
const { KNUCKLE_LINE_OFFSET } = require('../web/build-tests/features/forearm/forearmAngle.js')

const SIDE = 'right' // FreiHAND hands are all right hands
const SUP = MOVEMENTS['forearm-supination']
const PRON = MOVEMENTS['forearm-pronation']
const HALF = Number(process.env.HALF ?? 300)
const FPS = 30

const quantile = (xs, q) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(q * s.length))] : NaN }
const median = (xs) => quantile(xs, 0.5)
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length
const sd = (xs) => { const m = mean(xs); return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / (xs.length - 1)) }
const pct = (n, of) => (of ? `${Math.round((100 * n) / of)}%` : '–')
const f1 = (x) => (Number.isFinite(x) ? x.toFixed(1) : '–')

/** One frame as the app builds it end-on: body 33 (unused here) + hand 21, 0–1, hand scores rescaled. */
function image(frame, w, h) {
  const body = Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0, visibility: 0 }))
  if (!frame.hand) return null
  const hand = frame.hand.map(([x, y, s]) => ({ x: x / w, y: y / h, z: 0, visibility: Math.min(1, (s / END_ON_MIN_SCORE) * MIN_VISIBILITY) }))
  return [...body, ...hand]
}

/** Per frame: the reading (shake turn put back), whether the points are seen, and the position check. */
function frameReadings(clip, frames, spec) {
  const aspect = clip.width / clip.height
  // Supination reads the picture's clockwise turn as negative (right arm); pronation the other way.
  const way = spec === SUP ? 1 : -1
  return frames.map((f) => {
    const img = image(f, clip.width, clip.height)
    if (!img) return { angle: null, ok: false }
    const seen = spec.measured(SIDE).every((i) => img[i].visibility >= MIN_VISIBILITY)
    const ok = spec.positions.every((r) => r.ok(img, SIDE, aspect))
    return { angle: seen ? spec.angle(img, SIDE, aspect) + way * f.turn : null, ok }
  })
}

function replay(readings, spec, pose) {
  const session = new RomSession({ holds: 'new' })
  session.begin([SIDE], { maxStart: spec.maxStart, minChange: spec.minChange, minEndAlone: spec.minEndAlone })
  let stepStart = null
  for (let i = 0; i < readings.length; i++) {
    const t = (i * 1000) / FPS
    let s = session.update(readings[i].angle, readings[i].ok, t)
    if (s.phase === 'step' && pose === 'end' && s.steps[s.stepIndex].pose === 'start') {
      session.skip()
      s = session.update(readings[i].angle, readings[i].ok, t)
    }
    if (s.phase === 'step' && stepStart === null) stepStart = t
    if (s.phase === 'celebrate') return { reading: s.lastReading, seconds: (t - stepStart) / 1000 }
  }
  return null
}

const clips = process.argv.slice(2).flatMap((path) => {
  const result = JSON.parse(readFileSync(path, 'utf8'))
  if (result.error) throw new Error(`${path}: ${result.error}`)
  return result.data
})

const rows = []
for (const clip of clips) {
  const t = truth(clip.xyz)
  // Right arm: supination turns the knuckle line counter-clockwise as the camera sees it.
  const sup = -t.rotation - KNUCKLE_LINE_OFFSET
  const spec = sup >= 0 ? SUP : PRON
  const target = Math.abs(sup)
  const pose = target <= SUP.maxStart - 5 ? 'start' : target >= SUP.minEndAlone + 5 && target <= 110 ? 'end' : null
  const halves = [0, 1].map((h) => {
    const readings = frameReadings(clip, clip.frames.slice(h * HALF, (h + 1) * HALF), pose === 'start' ? SUP : spec)
    const usable = readings.filter((r) => r.angle !== null && r.ok).map((r) => r.angle)
    const seen = readings.filter((r) => r.angle !== null).map((r) => r.angle)
    const fistShare = readings.filter((r) => r.ok).length / readings.length
    return { usable, seen, fistShare, share: usable.length / readings.length, held: pose ? replay(readings, pose === 'start' ? SUP : spec, pose) : null }
  })
  const truthOnSpec = pose === 'start' ? sup : target
  rows.push({ index: clip.index, view: t.view, curl: t.curl, pose, truth: truthOnSpec, halves })
}

/** Why a hold didn't finish: the fist check, the knuckle line flipped end for end, or the reading out of the zone. */
function whyNot(run, pose) {
  if (run.fistShare < 0.6) return 'fist check (hand not pointing at the camera)'
  const typical = median(run.seen)
  if (Math.abs(typical - run.truth) > 90) return 'knuckle line flipped end for end'
  const inZone = pose === 'start' ? Math.abs(typical) <= SUP.maxStart : typical >= SUP.minEndAlone
  return inZone ? 'other (restarts)' : 'reading outside the zone'
}

console.log(`== ${clips.length} still-hand clips (FreiHAND, pointing at the camera within 30°), 2 × ${HALF / FPS} s each`)
const shares = rows.flatMap((r) => r.halves.map((h) => h.share))
const jitters = rows.flatMap((r) => r.halves.filter((h) => h.usable.length >= 10).map((h) => sd(h.usable)))
console.log(`frames usable (seen and fist check passed): median ${pct(median(shares), 1)}, under half usable in ${pct(shares.filter((s) => s < 0.5).length, shares.length)} of runs`)
console.log(`jitter on a still hand (SD of the frame readings): median ±${f1(median(jitters))}°, 90% of runs under ±${f1(quantile(jitters, 0.9))}°`)

for (const pose of ['start', 'end']) {
  const group = rows.filter((r) => r.pose === pose)
  const runs = group.flatMap((r) => r.halves.map((h) => ({ ...h, truth: r.truth })))
  const done = runs.filter((h) => h.held)
  const err = done.map((h) => h.held.reading - h.truth)
  const abs = err.map(Math.abs)
  const vsTypical = done.map((h) => Math.abs(h.held.reading - median(h.usable)))
  console.log(`\n${pose === 'start' ? 'START (thumb up, true reading within ±15°)' : 'END (true reading 40–110°, supination or pronation)'}: ${group.length} clips, ${runs.length} runs`)
  console.log(`  holds finished ${done.length}/${runs.length} (${pct(done.length, runs.length)}), in a median ${f1(median(done.map((h) => h.held.seconds)))} s`)
  for (const [lo, hi] of [[0, 15], [15, 30]]) {
    const band = group.filter((r) => r.view >= lo && r.view < hi).flatMap((r) => r.halves.map((h) => ({ ...h, truth: r.truth })))
    const e = band.filter((h) => h.held).map((h) => Math.abs(h.held.reading - h.truth))
    console.log(`    hand ${lo}–${hi}° off the camera's line: ${e.length}/${band.length} finished, median ${f1(median(e))}° from the truth, under 9° ${pct(e.filter((x) => x < 9).length, e.length)}`)
  }
  const reasons = {}
  for (const r of group) for (const h of r.halves) if (!h.held) reasons[whyNot({ ...h, truth: r.truth }, pose)] = (reasons[whyNot({ ...h, truth: r.truth }, pose)] ?? 0) + 1
  console.log(`    not finished: ${Object.entries(reasons).map(([k, v]) => `${k} ${v}`).join(', ') || 'none'}`)
  console.log(`  reading vs 3D truth: median ${f1(median(abs))}°, under 9° ${pct(abs.filter((x) => x < 9).length, abs.length)}, worst ${f1(Math.max(...abs))}°, bias ${f1(median(err))}°, error SD ${f1(sd(err))}°`)
  console.log(`  reading vs the clip's own typical angle: median ${f1(median(vsTypical))}°`)
  const both = group.filter((r) => r.halves.every((h) => h.held))
  if (both.length >= 3) {
    const diff = both.map((r) => Math.abs(r.halves[0].held.reading - r.halves[1].held.reading))
    console.log(`  repeat (same clip, other ${HALF / FPS} s): ${both.length} clips with both: difference median ${f1(median(diff))}°, worst ${f1(Math.max(...diff))}°, ICC ${icc21(both.map((r) => r.halves.map((h) => h.held.reading))).toFixed(3)}`)
    console.log(`  agreement with 3D truth (first run): ICC ${icc21(both.map((r) => [r.halves[0].held.reading, r.truth])).toFixed(3)} on true angles spread SD ${f1(sd(both.map((r) => r.truth)))}°`)
  }
  if (pose === 'end' && err.length > 3) {
    // The clips' true angles spread far wider than patients' do, which flatters ICC. Expected ICC
    // for a clinic-like spread: true variance ÷ (true variance + error variance + bias²).
    const errVar = sd(err) ** 2 + median(err) ** 2
    for (const spread of [8, 15]) console.log(`  expected ICC against the truth if patients' true range spreads SD ${spread}°: ${((spread ** 2) / (spread ** 2 + errVar)).toFixed(2)}`)
  }
}

// Does the model's score tell good knuckle points from bad? Each frame's knuckle line against the truth.
console.log(`\nknuckle line error per frame, by the lower of the two knuckle scores (all clips):`)
const BANDS = [[0, 0.1], [0.1, 0.2], [0.2, 0.3], [0.3, 0.4], [0.4, 0.6], [0.6, 9]]
const byBand = BANDS.map(() => [])
for (const clip of clips) {
  const t = truth(clip.xyz)
  for (const f of clip.frames) {
    if (!f.hand) continue
    const score = Math.min(f.hand[5][2], f.hand[17][2])
    const e = Math.abs(wrap(pictureAngle(f.hand[17], f.hand[5]) - f.turn - t.rotation))
    byBand[BANDS.findIndex(([lo, hi]) => score >= lo && score < hi)].push(e)
  }
}
BANDS.forEach(([lo, hi], b) => {
  const e = byBand[b]
  console.log(`  score ${lo}–${hi === 9 ? '' : hi}`.padEnd(16) + `${String(e.length).padStart(6)} frames, median ${f1(median(e))}°, under 9° ${pct(e.filter((x) => x < 9).length, e.length)}`)
})
