// Replays real model output (recorded by the harness on the 10 s shaky test videos) through the
// app's own session logic, with the stabilizer on/off and the new/old hold rule.
// Usage: node tools/replay_holds.mjs <harness video result.json> [...]
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const { RomSession } = require('../web/build-tests/features/rom/RomSession.js')
const { AngleSmoother } = require('../web/build-tests/smoothing/AngleSmoother.js')

const FPS = 30
const ELBOW_LIMITS = { maxStart: 60, minChange: 30, minEndAlone: 60 }
// The stabilizer that was live before (readings were taken from it).
const STRONG = { medianFrames: 5, holdFrames: 15, minSamples: 5, minCutoff: 0.5, beta: 0.05 }
const COMBOS = [
  ['before: old rule, strong-stabilized readings', 'old', STRONG],
  ['new rule, strong-stabilized readings', 'new', STRONG],
  ['now: new rule, raw readings', 'new', null],
]

/** One clip through the session: returns the reading and how long the step took, or null. */
function replay(seq, holds, stabilizer) {
  const session = new RomSession({ holds })
  const smoother = stabilizer && new AngleSmoother(stabilizer)
  session.begin([seq.side], ELBOW_LIMITS)
  // Clips with a bent arm are measured as the end step; straight ones as the start step.
  const wantBend = seq.label >= 60
  let stepStart = null
  for (let i = 0; i < seq.frames.length; i++) {
    const t = (i * 1000) / FPS
    const f = seq.frames[i]
    const raw = f.angle2d !== undefined && f.visibility >= 0.5 ? f.angle2d : null
    const angle = stabilizer ? smoother.update(raw, t) : raw
    // Position checks aren't part of this test; an unseen arm arrives as a missing angle.
    let s = session.update(angle, holds === 'old' ? raw !== null : true, t)
    if (s.phase === 'step' && wantBend && s.steps[s.stepIndex].pose === 'start') {
      session.skip()
      s = session.update(angle, holds === 'old' ? raw !== null : true, t)
    }
    if (s.phase === 'step' && stepStart === null) stepStart = t
    if (s.phase === 'celebrate') return { reading: s.lastReading, seconds: (t - stepStart) / 1000 }
  }
  return null
}

for (const path of process.argv.slice(2)) {
  const result = JSON.parse(readFileSync(path, 'utf8'))
  const rows = {}
  const perClip = []
  for (const [label, holds, stabilizer] of COMBOS) {
    const done = []
    for (const seq of result.data) {
      const r = replay(seq, holds, stabilizer)
      if (r) done.push({ ...r, error: Math.abs(r.reading - seq.label) })
      perClip.push({ clip: seq.name, label, true: Math.round(seq.label), reading: r ? Math.round(r.reading) : '–' })
    }
    const errors = done.map((d) => d.error).sort((a, b) => a - b)
    const times = done.map((d) => d.seconds).sort((a, b) => a - b)
    rows[label] = {
      finished: `${done.length}/${result.data.length}`,
      'typical time': times.length ? `${times[times.length >> 1].toFixed(1)} s` : '–',
      'average error': errors.length ? `${(errors.reduce((a, b) => a + b, 0) / errors.length).toFixed(1)}°` : '–',
      'median error': errors.length ? `${errors[errors.length >> 1].toFixed(1)}°` : '–',
      'worst error': errors.length ? `${errors[errors.length - 1].toFixed(1)}°` : '–',
    }
  }
  console.log(`\n== ${result.model} (${result.data.length} clips, 10 s each, real model output)`)
  console.table(rows)
}
