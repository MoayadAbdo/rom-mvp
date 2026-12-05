// The hand test's readings on InterHand2.6M against 3D truth. For every step: the pictures whose true
// pose and side match it, how many each method reads (hand found, the app's view check passed), and
// each joint's error. Several methods can be compared on the same pictures.
// Usage: node tools/score_interhand.mjs <manifest.json> <name>=<result.json>[,<more chunks>]:<reading>[:<gate>] ...
//   reading: app (readStep in the harness) | flat (same 2D bend recomputed here) | world (MediaPipe 3D world points)
//   gate: own (this run's view check, default) | none | <name> (another method's view check)
//   avg needs a 4th part: the other method's name (its points are averaged with this run's)
//   5th part: a stricter side-on bar, <most> (curl steps only) or <least>-<most> (all edge steps)
//   env: SAME=1 (only pictures every method reads), BINS=1 (split by true view), TILT=<max true view, °>, STEPS=a,b
import { readFileSync } from 'node:fs'
import { readingOf } from './ih_read.mjs'
import { PERSON, stepsShown, trueBends, trueView } from './ih_truth.mjs'

const [manifestPath, ...specs] = process.argv.slice(2)
const truthOf = new Map(JSON.parse(readFileSync(manifestPath, 'utf8')).map((m) => [m.file, m]))
const methods = specs.map((s) => {
  const [name, rest] = s.split('=')
  const [files, reading = 'app', gate = 'own', with_, spread] = rest.split(':')
  const rows = new Map(files.split(',').flatMap((p) => JSON.parse(readFileSync(p, 'utf8')).data).map((r) => [r.file, r]))
  return { name, reading, gate, rows, with: with_ || undefined, spread: spread || process.env.SPREAD }
})
const byName = Object.fromEntries(methods.map((m) => [m.name, m]))
const STEPS = process.env.STEPS?.split(',') ?? ['open-thumb', 'curl-index', 'curl-middle', 'open-palm', 'thumb-bend', 'open-little', 'curl-little', 'curl-ring', 'curl-ring (index up)']
const TILT = Number(process.env.TILT ?? 91)
const median = (xs) => (xs.length ? [...xs].sort((a, b) => a - b)[xs.length >> 1] : NaN)
const share = (xs, f) => (xs.length ? Math.round((100 * xs.filter(f).length) / xs.length) : NaN)
const fmt = (x, d = 1) => (Number.isFinite(x) ? x.toFixed(d) : '–')

/** This method's reading of one joint in one picture for one step, or undefined (not found, view refused). */
function read(method, file, appStep, key) {
  const row = method.rows.get(file)
  if (!row?.pts) return undefined
  const gateRow = method.gate === 'own' ? row : method.gate === 'none' ? null : byName[method.gate].rows.get(file)
  if (gateRow !== null && gateRow?.steps?.[appStep]?.ok !== true) return undefined
  // SPREAD=<bar>: a stricter side-on check for the edge steps (knuckle spread ÷ hand length, the model's points).
  // A 5th part (or SPREAD=) per method: <most> for the curls, or <least>-<most> for every edge step.
  const bar = method.spread
  if (bar && !key.startsWith('thumb') && (bar.includes('-') || appStep.startsWith('curl'))) {
    const p = (gateRow ?? row).pts
    const spread = Math.hypot(p[5][0] - p[17][0], p[5][1] - p[17][1]) / Math.hypot(p[9][0] - p[0][0], p[9][1] - p[0][1])
    const [lo, hi] = bar.split('-').map(Number)
    if (hi === undefined ? spread > lo : spread < lo || spread > hi) return undefined
  }
  const v = readingOf(row, appStep, key, method.reading, method.with ? byName[method.with].rows.get(file) : undefined)
  return Number.isFinite(v) ? v : undefined
}

export const results = []
for (const [file, m] of truthOf) {
  if (!methods.some((x) => x.rows.has(file))) continue
  const truth = trueBends(m.xyz, m.side)
  const view = trueView(m.xyz, m.side)
  for (const shown of stepsShown(truth, view)) {
    if (!STEPS.includes(shown.id)) continue
    for (const key of shown.own) {
      const tilt = key.startsWith('thumb') ? view.palm : view.fingers
      if (tilt >= TILT) continue
      const values = methods.map((x) => read(x, file, shown.appStep, key))
      results.push({
        step: shown.id, key, truth: truth[key], values, tilt, file, cam: m.cam, frame: m.frame, clip: `${m.split}/${m.capture}/${m.seq}/${m.cam}`,
        pose: `${m.split}/${m.capture}/${m.seq}/${m.frame}`, person: PERSON[m.split ?? 'test'][m.capture],
        found: methods.map((x) => !!x.rows.get(file)?.pts),
      })
    }
  }
}

function cells(rs) {
  const same = process.env.SAME ? rs.filter((r) => r.values.every((v) => v !== undefined)) : rs
  return methods.map((_, i) => {
    const got = same.filter((r) => r.values[i] !== undefined)
    const err = got.map((r) => Math.abs(r.values[i] - r.truth))
    const people = new Set(got.map((r) => r.person)).size
    const bias = median(got.map((r) => r.values[i] - r.truth))
    return `${fmt(median(err))}°, ${share(err, (e) => e < 9)}%${process.env.BIAS ? `, bias ${fmt(bias)}°` : ''} (${got.length}/${new Set(got.map((r) => r.pose)).size}/${people})`
  })
}
console.log(`Methods: ${methods.map((m) => `${m.name} = ${m.reading}, gate ${m.gate}`).join('; ')}${process.env.SAME ? '; only pictures all methods read' : ''}${TILT < 91 ? `; true view under ${TILT}°` : ''}`)
console.log(`| Step, joint | Pictures (pose + side) | True bend | ${methods.map((m) => `${m.name}: error, under 9° (pictures/poses/people)`).join(' | ')} |`)
console.log(`|---|---|---|${methods.map(() => '---').join('|')}|`)
for (const stepId of STEPS) {
  for (const key of [...new Set(results.filter((r) => r.step === stepId).map((r) => r.key))]) {
    const rs = results.filter((r) => r.step === stepId && r.key === key)
    console.log(`| ${stepId} ${key} | ${rs.length} | ${fmt(median(rs.map((r) => r.truth)), 0)}° | ${cells(rs).join(' | ')} |`)
    if (process.env.BINS) {
      for (const [lo, hi] of [[0, 15], [15, 30], [30, 45], [45, 91]]) {
        const b = rs.filter((r) => r.tilt >= lo && r.tilt < hi)
        if (b.length) console.log(`|   view ${lo}–${hi}° off | ${b.length} | ${fmt(median(b.map((r) => r.truth)), 0)}° | ${cells(b).join(' | ')} |`)
      }
    }
  }
}
