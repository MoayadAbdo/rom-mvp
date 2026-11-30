// Holds with and without the stabilizer (angle smoothing) and with the old vs new hold rule,
// on simulated people holding at the end of their range.
//   old rule: angle within ±3° of where the hold started; any bad frame restarts
//   new rule: DIGITS-style zone hold + 3-of-5 quality vote; reading = best 1.5 s within the hold
// Usage: (cd web && npx tsc -p tsconfig.test.json) && node tools/compare_holds.mjs
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const { AngleSmoother } = require('../web/build-tests/smoothing/AngleSmoother.js')
const { ZoneHold } = require('../web/build-tests/features/rom/ZoneHold.js')
const { QualityVote } = require('../web/build-tests/features/rom/QualityVote.js')

const FPS = 30
const RUNS = 300
const LIMIT_S = 10
const TRUE = 135

let seed = 7
const rand = () => ((seed = (seed * 1664525 + 1013904223) % 2 ** 32) / 2 ** 32)
const gauss = () => Math.sqrt(-2 * Math.log(rand() + 1e-12)) * Math.cos(2 * Math.PI * rand())

function oldRule() {
  let start = null
  let anchor = 0
  let values = []
  return (angle, ok, t) => {
    if (!ok || angle === null) {
      start = null
      return null
    }
    if (start === null || Math.abs(angle - anchor) > 3) [start, anchor, values] = [t, angle, []]
    values.push(angle)
    return t - start >= 3000 ? [...values].sort((a, b) => a - b)[values.length >> 1] : null
  }
}

function newRule() {
  const hold = new ZoneHold(3000, 1500)
  const vote = new QualityVote()
  return (angle, ok, t) => {
    const good = vote.update(ok)
    return hold.update(good && angle !== null && angle >= 100 ? angle : null, t, 'max').held
  }
}

const RULES = [
  ['old rule, no stabilizer', oldRule, false],
  ['old rule + stabilizer (before)', oldRule, true],
  ['new rule, no stabilizer', newRule, false],
  ['new rule + stabilizer (now)', newRule, true],
]

function scenario(name, { sway, jitter, blipRate, spikeRate = 0, creepS = 0 }) {
  const out = {}
  for (const [label, make, stabilized] of RULES) {
    const readings = []
    const times = []
    for (let run = 0; run < RUNS; run++) {
      const decide = make()
      const smooth = new AngleSmoother()
      const phase = rand() * 6
      for (let i = 0; i < LIMIT_S * FPS; i++) {
        const t = (i * 1000) / FPS
        const target = creepS ? Math.min(TRUE, 100 + (35 * t) / (creepS * 1000)) : TRUE
        const spike = rand() < spikeRate ? 25 * (rand() < 0.5 ? -1 : 1) : 0
        const raw = target + sway * Math.sin(t / 700 + phase) + jitter * gauss() + spike
        const angle = stabilized ? smooth.update(raw, t) : raw
        const held = decide(angle, rand() >= blipRate, t)
        if (held !== null) {
          readings.push(held)
          times.push(t / 1000)
          break
        }
      }
    }
    const n = readings.length
    const mean = n ? readings.reduce((a, b) => a + b, 0) / n : 0
    const spread = n ? Math.sqrt(readings.reduce((a, b) => a + (b - mean) ** 2, 0) / n) : 0
    times.sort((a, b) => a - b)
    out[label] = {
      finished: `${Math.round((100 * n) / RUNS)}%`,
      time: n ? `${times[n >> 1].toFixed(1)} s` : '–',
      'error vs true': n ? `${(readings.reduce((a, b) => a + Math.abs(b - TRUE), 0) / n).toFixed(1)}°` : '–',
      'repeat spread': n ? `±${spread.toFixed(1)}°` : '–',
    }
  }
  console.log(`\n${name}`)
  console.table(out)
}

scenario('1. Steady person, steady camera', { sway: 1, jitter: 1, blipRate: 0 })
scenario('2. Normal small sway (±4°), model jitter', { sway: 4, jitter: 1.5, blipRate: 0.01 })
scenario('3. Tired at end of range (±6° sway), 3% glitchy position frames', { sway: 6, jitter: 2, blipRate: 0.03 })
scenario('4. Still rising when the hold starts (135° after 2 s)', { sway: 3, jitter: 1.5, blipRate: 0.01, creepS: 2 })
scenario('5. Model glitches: 2% of frames 25° off', { sway: 2, jitter: 1.5, blipRate: 0.01, spikeRate: 0.02 })
