// Replays real model output on shaky still-arm clips of the shoulder movements that need a
// direction or a rotation, through the app's own movement code and hold rule.
// Each clip holds one pose (start or end); the true angle is the app's angle on the labeled points.
// Usage: (cd web && npx tsc -p tsconfig.test.json) && node tools/replay_planes.mjs <video result.json> [...]
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const { MOVEMENTS } = require('../web/build-tests/features/movements/catalog.js')
const { RomSession } = require('../web/build-tests/features/rom/RomSession.js')
const { MIN_VISIBILITY } = require('../web/build-tests/thresholds.js')
const { movementChecks } = require('../web/build-tests/features/movements/movementChecks.js')
// ALL_CHECKS=1: gate frames on every check the app shows (view, distance, facing...), not just the movement's own rules.
const ALL_CHECKS = process.env.ALL_CHECKS === '1'

const COCO_TO_APP = { 0: 0, 5: 11, 6: 12, 7: 13, 8: 14, 9: 15, 10: 16, 11: 23, 12: 24 }
const blank = () => Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0, visibility: 0 }))
const median = (xs) => [...xs].sort((a, b) => a - b)[xs.length >> 1]
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length

function movementOf(clip) {
  if (clip.kind === 'flexion') return MOVEMENTS['shoulder-flexion']
  if (clip.kind === 'abduction') return MOVEMENTS['shoulder-abduction']
  if (clip.kind === 'extension') return MOVEMENTS['shoulder-extension']
  if (clip.kind === 'adduction') return MOVEMENTS['shoulder-adduction']
  return MOVEMENTS[clip.label < 0 ? 'shoulder-internal-rotation' : 'shoulder-external-rotation']
}

function labeled(clip) {
  const [cx, cy, w, h] = clip.crop
  const image = blank()
  for (const [coco, app] of Object.entries(COCO_TO_APP)) {
    const k = clip.keypoints.slice(3 * coco, 3 * coco + 3)
    image[app] = { x: (k[0] - cx) / w, y: (k[1] - cy) / h, z: 0, visibility: k[2] > 0 ? 1 : 0 }
  }
  return image
}

/** One clip through the session: the reading, how long it took, and how often a frame gave an angle. */
function replay(clip) {
  const spec = movementOf(clip)
  const [, , w, h] = clip.crop
  const aspect = w / h
  const truthPoints = labeled(clip)
  const truth = spec.angle(truthPoints, clip.side, aspect)
  // Photos where even the labels fail the app's own position rules aren't the test pose.
  if (!Number.isFinite(truth) || (spec.positions ?? []).some((r) => !r.ok(truthPoints, clip.side, aspect))) return { notPose: true }
  const session = new RomSession({ holds: 'new' })
  session.begin([clip.side], { maxStart: spec.maxStart, minChange: spec.minChange, minEndAlone: spec.minEndAlone })
  let measured = 0
  let positionOk = 0
  const frameErrors = []
  let stepStart = null
  let result = null
  for (let i = 0; i < clip.frames.length; i++) {
    const t = (i * 1000) / clip.fps
    const found = clip.frames[i].found
    const image = found?.map(([x, y, v]) => ({ x: x / w, y: y / h, z: 0, visibility: v }))
    const seen = image && spec.measured(clip.side).every((p) => image[p].visibility >= MIN_VISIBILITY)
    const value = seen ? spec.angle(image, clip.side, aspect) : NaN
    const angle = Number.isFinite(value) ? value : null
    const ok = image
      ? ALL_CHECKS
        ? movementChecks(image, spec, clip.side, aspect).every((c) => c.ok)
        : (spec.positions ?? []).every((r) => r.ok(image, clip.side, aspect))
      : false
    if (angle !== null) {
      measured++
      frameErrors.push(Math.abs(angle - truth))
    }
    if (ok) positionOk++
    if (result) continue
    let s = session.update(angle, ok, t)
    if (s.phase === 'step' && clip.pose === 'end' && s.steps[s.stepIndex].pose === 'start') {
      session.skip()
      s = session.update(angle, ok, t)
    }
    if (s.phase === 'step' && stepStart === null) stepStart = t
    if (s.phase === 'celebrate') result = { reading: s.lastReading, seconds: (t - stepStart) / 1000 }
  }
  const n = clip.frames.length
  return { ...result, truth, measured: measured / n, positionOk: positionOk / n, frameError: frameErrors.length ? mean(frameErrors) : null }
}

for (const path of process.argv.slice(2)) {
  const result = JSON.parse(readFileSync(path, 'utf8'))
  if (result.error) throw new Error(result.error)
  const groups = {}
  for (const clip of result.data) {
    const key = `${clip.kind} ${clip.pose}${clip.kind === 'rotation' && clip.pose === 'end' ? (clip.label < 0 ? ' (in)' : ' (out)') : ''}`
    ;(groups[key] ??= []).push(replay(clip))
  }
  const rows = {}
  const all = []
  for (const [key, every] of Object.entries(groups)) {
    const runs = every.filter((r) => !r.notPose)
    all.push(...runs)
    const done = runs.filter((r) => r.reading !== undefined)
    const errors = done.map((r) => Math.abs(r.reading - r.truth))
    rows[key] = {
      finished: `${done.length}/${runs.length}`,
      'not the test pose': every.length - runs.length,
      'typical time': done.length ? `${median(done.map((r) => r.seconds)).toFixed(1)} s` : '–',
      'reading error (median / worst)': errors.length ? `${median(errors).toFixed(1)}° / ${Math.max(...errors).toFixed(1)}°` : '–',
      'frames with an angle': `${Math.round(100 * mean(runs.map((r) => r.measured)))}%`,
      'position ok': `${Math.round(100 * mean(runs.map((r) => r.positionOk)))}%`,
      'frame error': runs.some((r) => r.frameError !== null) ? `${mean(runs.filter((r) => r.frameError !== null).map((r) => r.frameError)).toFixed(1)}°` : '–',
    }
  }
  const done = all.filter((r) => r.reading !== undefined)
  console.log(`\n== ${result.model}: ${done.length}/${all.length} holds finished, reading error median ${median(done.map((r) => Math.abs(r.reading - r.truth))).toFixed(1)}°`)
  console.table(rows)
}
