// Replays still-hand clips (real body and hand model output, every frame) through the app's own
// wrist movement code and hold rule. The hand doesn't move, so a good hold finishes and its reading
// matches the clip's typical angle; jitter = how much the per-frame angle wanders.
// Usage: (cd web && npx tsc -p tsconfig.test.json) && node tools/replay_wrist.mjs <wristclips result.json>
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const { movementSpec } = require('../web/build-tests/features/movements/catalog.js')
const { RomSession } = require('../web/build-tests/features/rom/RomSession.js')
const { MIN_VISIBILITY } = require('../web/build-tests/thresholds.js')
const { HAND_MIN_SCORE } = require('../web/build-tests/features/wrist/handIndex.js')

const median = (xs) => [...xs].sort((a, b) => a - b)[xs.length >> 1]
const spread = (xs) => {
  const m = xs.reduce((a, b) => a + b, 0) / xs.length
  return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length)
}

/** One frame as the app builds it: body 33 + hand 21, 0–1, hand scores rescaled. */
function image(frame, w, h) {
  if (!frame.found || !frame.foundHand) return null
  const body = frame.found.map(([x, y, v]) => ({ x: x / w, y: y / h, z: 0, visibility: v }))
  const hand = frame.foundHand.map(([x, y, s]) => ({ x: x / w, y: y / h, z: 0, visibility: Math.min(1, (s / HAND_MIN_SCORE) * MIN_VISIBILITY) }))
  return [...body.slice(0, 33), ...hand]
}

function frameReadings(clip, spec) {
  const aspect = clip.width / clip.height
  return clip.frames.map((f) => {
    const img = image(f, clip.width, clip.height)
    if (!img) return { angle: null, ok: false }
    const seen = spec.measured(clip.side).every((i) => img[i].visibility >= MIN_VISIBILITY)
    const ok = (spec.positions ?? []).every((r) => r.ok(img, clip.side, aspect))
    const value = seen ? spec.angle(img, clip.side, aspect) : NaN
    return { angle: Number.isFinite(value) ? value : null, ok }
  })
}

function replay(readings, spec, side, pose, fps) {
  const session = new RomSession({ holds: 'new' })
  session.begin([side], { maxStart: spec.maxStart, minChange: spec.minChange, minEndAlone: spec.minEndAlone })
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

const result = JSON.parse(readFileSync(process.argv[2], 'utf8'))
if (result.error) throw new Error(result.error)
const rows = []
for (const clip of result.data) {
  // Pick the movement whose position rules the clip fits most often (palm to camera, or edge-on).
  const candidates = ['wrist-ulnar-deviation', 'wrist-flexion'].map((id) => {
    const spec = movementSpec(id, 'upright')
    const readings = frameReadings(clip, spec)
    return { id, spec, readings, okShare: readings.filter((r) => r.ok && r.angle !== null).length / readings.length }
  })
  const best = candidates.sort((a, b) => b.okShare - a.okShare)[0]
  const angles = best.readings.filter((r) => r.angle !== null && r.ok).map((r) => r.angle)
  const row = { clip: clip.name, movement: best.id.replace('wrist-', ''), 'frames usable': `${Math.round(100 * best.okShare)}%` }
  if (angles.length < 10) {
    rows.push({ ...row, result: 'not enough usable frames' })
    continue
  }
  const typical = median(angles)
  // Inside the start zone (wrist straight) → test the start hold; well past it → the end hold.
  const pose = Math.abs(typical) <= best.spec.maxStart - 5 ? 'start' : typical >= best.spec.minEndAlone + 5 ? 'end' : null
  const r = pose ? replay(best.readings, best.spec, clip.side, pose, clip.fps) : null
  rows.push({
    ...row,
    typical: `${typical.toFixed(0)}°`,
    jitter: `±${spread(angles).toFixed(1)}°`,
    hold: pose ?? 'between zones',
    result: !pose ? '–' : r ? `done in ${r.seconds.toFixed(1)} s, ${r.reading.toFixed(0)}° (${(r.reading - typical >= 0 ? '+' : '') + (r.reading - typical).toFixed(1)}°)` : 'did not finish',
  })
}
console.log(`== ${result.model}`)
console.table(rows)
const tested = rows.filter((r) => r.hold === 'start' || r.hold === 'end')
console.log(`holds finished: ${tested.filter((r) => r.result.startsWith('done')).length}/${tested.length}`)
