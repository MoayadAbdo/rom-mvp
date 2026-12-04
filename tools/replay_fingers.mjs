// Replays still-finger clips (real hand-model output on every frame of shaky FreiHAND clips) through
// the app's own thumb and finger movement code, checks and hold rule. The hand doesn't move, so a good
// hold finishes, and its reading should match the picture's true 3D bend. Each picture has two clips
// with different shake: their two readings show repeatability.
// A joint is tested at the start pose when nearly straight (under 15°) and at the end pose when bent
// past where the app counts an end reading; other joints in the clip are skipped.
// Usage: (cd web && npx tsc -p tsconfig.test.json) && node tools/replay_fingers.mjs <fingerclips result.json> <freihand dir> [--bar 0.5] [--json out.json]
//   --bar: count hand points as seen only from this score (the app uses the usual hand score, 0.3).
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fmt, icc21, median, pct, share } from './agreement.mjs'
import { JOINTS, trueBend } from './freihand_fingers.mjs'

const require = createRequire(import.meta.url)
const { MOVEMENTS } = require('../web/build-tests/features/movements/catalog.js')
const { movementChecks } = require('../web/build-tests/features/movements/movementChecks.js')
const { RomSession } = require('../web/build-tests/features/rom/RomSession.js')
const { MIN_VISIBILITY } = require('../web/build-tests/thresholds.js')
const { HAND_MIN_SCORE } = require('../web/build-tests/features/wrist/handIndex.js')

const [resultPath, freihandDir, ...flags] = process.argv.slice(2)
const barAt = flags.indexOf('--bar')
const bar = barAt >= 0 ? Number(flags[barAt + 1]) : HAND_MIN_SCORE
const SIDE = 'right' // FreiHAND hands are all right hands
const GROUP_JOINTS = {
  thumb: ['index', 'middle'].flatMap((f) => ['mp', 'pip', 'dip'].map((l) => `${f}-${l}`)),
  little: ['ring', 'little'].flatMap((f) => ['mp', 'pip', 'dip'].map((l) => `${f}-${l}`)),
  palm: ['thumb-mp', 'thumb-ip'],
}
const labelName = (id) => {
  const [part, level] = id.split('-')
  return `${part} ${level.toUpperCase()}`
}
/** Groups by a key (Object.groupBy needs a newer Node). */
const groupBy = (xs, key) => xs.reduce((m, x) => ((m[key(x)] ??= []).push(x), m), {})
const spread = (xs) => {
  const m = xs.reduce((a, b) => a + b, 0) / xs.length
  return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length)
}

/** One frame as the app builds it: 33 body points (unseen here) + 21 hand points, 0–1, scores rescaled. */
function image(hand, w, h) {
  const body = Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0, visibility: 0 }))
  if (!hand) return null
  const rescaled = (s) => Math.min(1, (s / HAND_MIN_SCORE) * MIN_VISIBILITY)
  // A stricter bar: points under it count as unseen.
  const vis = (s) => (s >= bar ? Math.max(MIN_VISIBILITY, rescaled(s)) : Math.min(rescaled(s), 0.99 * MIN_VISIBILITY))
  return [...body, ...hand.map(([x, y, s]) => ({ x: x / w, y: y / h, z: 0, visibility: vis(s) }))]
}

function frameReadings(clip, spec) {
  const aspect = clip.width / clip.height
  return clip.frames.map((f) => {
    const img = image(f, clip.width, clip.height)
    if (!img) return { angle: null, ok: false }
    const seen = spec.measured(SIDE).every((i) => img[i].visibility >= MIN_VISIBILITY)
    const value = seen ? spec.angle(img, SIDE, aspect) : NaN
    const ok = movementChecks(img, spec, SIDE, aspect).every((c) => c.ok)
    return { angle: Number.isFinite(value) ? value : null, ok }
  })
}

function replay(readings, spec, pose, fps) {
  const session = new RomSession({ holds: 'new' })
  session.begin([SIDE], { maxStart: spec.maxStart, minChange: spec.minChange, minEndAlone: spec.minEndAlone })
  let stepStart = null
  for (let i = 0; i < readings.length; i++) {
    const t = (i * 1000) / fps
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

const result = JSON.parse(readFileSync(resultPath, 'utf8'))
if (result.error) throw new Error(result.error)
const labels = new Map(JSON.parse(readFileSync(`${freihandDir}/manifest.json`, 'utf8')).map((it) => [it.file, it]))

const rows = []
for (const clip of result.data) {
  const item = labels.get(clip.file)
  for (const id of GROUP_JOINTS[clip.group]) {
    const spec = MOVEMENTS[id]
    const name = labelName(id)
    const truth = trueBend(item.xyz, name, JOINTS[name])
    const pose = Math.abs(truth) < 15 ? 'start' : truth >= spec.minEndAlone + 5 ? 'end' : null
    if (!pose) continue
    const readings = frameReadings(clip, spec)
    const angles = readings.map((r) => r.angle).filter((a) => a !== null)
    const held = replay(readings, spec, pose, clip.fps)
    rows.push({
      id,
      pose,
      file: clip.file,
      repeat: clip.repeat,
      truth,
      held: held?.reading ?? null,
      seconds: held?.seconds ?? null,
      seen: angles.length / readings.length,
      okShare: readings.filter((r) => r.ok).length / readings.length,
      typical: angles.length ? median(angles) : null,
      jitter: angles.length > 1 ? spread(angles) : null,
    })
  }
}

console.log(`== ${resultPath.split('/').pop()}, points seen from score ${bar}: ${result.data.length} clips`)
console.log('joint      pose  | finished (median s) | held vs 3D: median, <9°, worst | frame jitter | repeat |Δ|')
const ids = [...new Set(rows.map((r) => r.id))]
const out = {}
for (const id of ids) {
  const mine = rows.filter((r) => r.id === id)
  const pairsOf = (g) =>
    Object.values(groupBy(g, (r) => `${r.file}:${r.pose}`))
      .filter((p) => p.length === 2 && p.every((r) => r.held !== null))
      .map((p) => p.map((r) => r.held))
  const done = mine.filter((r) => r.held !== null)
  out[id] = { retestIcc: icc21(pairsOf(mine)), pairs: pairsOf(mine).length, agreeIcc: icc21(done.map((r) => [r.held, r.truth])) }
  for (const pose of ['start', 'end']) {
    const g = mine.filter((r) => r.pose === pose)
    if (!g.length) continue
    const fin = g.filter((r) => r.held !== null)
    const err = fin.map((r) => Math.abs(r.held - r.truth))
    const deltas = pairsOf(g).map(([a, b]) => Math.abs(a - b))
    out[id][pose] = { clips: g.length, finished: fin.length, error: median(err), under9: share(err, (x) => x < 9), worst: Math.max(...err), retestDelta: median(deltas) }
    console.log(
      `${id.padEnd(10)} ${pose.padEnd(5)} | ${String(fin.length).padStart(3)}/${String(g.length).padEnd(3)} (${fmt(median(fin.map((r) => r.seconds)))}) | ${fmt(median(err)).padStart(5)}°, ${pct(share(err, (x) => x < 9)).padStart(4)}, ${fmt(Math.max(...err)).padStart(5)}° | ±${fmt(median(g.map((r) => r.jitter)))}° | ${fmt(median(deltas))}°`,
    )
  }
  console.log(`${''.padEnd(16)} repeat ICC ${fmt(out[id].retestIcc, 2)} (${out[id].pairs} pairs), held vs 3D ICC ${fmt(out[id].agreeIcc, 2)} (${done.length})`)
}
const why = rows.filter((r) => r.held === null)
console.log(`\nunfinished: ${why.length} of ${rows.length}; of those, frames with a reading ${pct(median(why.map((r) => r.seen)))} (median), position ok ${pct(median(why.map((r) => r.okShare)))}`)
const jsonAt = flags.indexOf('--json')
if (jsonAt >= 0) (await import('node:fs')).writeFileSync(flags[jsonAt + 1], JSON.stringify({ joints: out, rows }))
