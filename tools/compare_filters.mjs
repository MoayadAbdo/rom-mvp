// Compares smoothing options on a simulated elbow movement with measured-size camera noise.
// Usage: (cd web && npx tsc -p tsconfig.test.json) && node tools/compare_filters.mjs
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const { AngleSmoother } = require('../web/build-tests/smoothing/AngleSmoother.js')
const { OneEuroFilter } = require('../web/build-tests/smoothing/OneEuroFilter.js')
const { RollingWindow } = require('../web/build-tests/smoothing/RollingWindow.js')

const FPS = 30
const NOISE_SD = 1.5 // degrees; RTMPose frame-to-frame jitter measured on the shaky videos
const SPIKE_RATE = 0.02 // 2% of frames badly wrong
const RUNS = 50

// Seeded random so every run gives the same numbers.
let seed = 42
const rand = () => ((seed = (seed * 1664525 + 1013904223) % 2 ** 32) / 2 ** 32)
const gauss = () => Math.sqrt(-2 * Math.log(rand() + 1e-12)) * Math.cos(2 * Math.PI * rand())

/** True angle: rest 0.5 s, bend to 140° over 1.5 s, hold 1.5 s, straighten over 1.5 s, rest. */
function truth(t) {
  const ease = (u) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(Math.max(u, 0), 1))
  if (t < 0.5) return 0
  if (t < 2) return 140 * ease((t - 0.5) / 1.5)
  if (t < 3.5) return 140
  if (t < 5) return 140 * (1 - ease((t - 3.5) / 1.5))
  return 0
}

const candidates = {
  'median 15 (old)': () => {
    const w = new RollingWindow(15)
    return (v) => (w.push(v), w.median())
  },
  'median 7': () => {
    const w = new RollingWindow(7)
    return (v) => (w.push(v), w.median())
  },
  'app AngleSmoother (default)': () => {
    const s = new AngleSmoother()
    return (v, t) => s.update(v, t)
  },
  'one euro (1 Hz, 0.02)': () => {
    const f = new OneEuroFilter(1, 0.02)
    return (v, t) => f.update(v, t)
  },
  'one euro (0.5 Hz, 0.05)': () => {
    const f = new OneEuroFilter(0.5, 0.05)
    return (v, t) => f.update(v, t)
  },
  'median 5 → one euro (1 Hz, 0.02)': () => {
    const w = new RollingWindow(5)
    const f = new OneEuroFilter(1, 0.02)
    return (v, t) => {
      w.push(v)
      return f.update(w.median(), t)
    }
  },
  'median 5 → one euro (0.5 Hz, 0.05)': () => {
    const w = new RollingWindow(5)
    const f = new OneEuroFilter(0.5, 0.05)
    return (v, t) => {
      w.push(v)
      return f.update(w.median(), t)
    }
  },
}

const rows = []
for (const [name, make] of Object.entries(candidates)) {
  let holdSq = 0, holdN = 0, moveSq = 0, moveN = 0, peakErr = 0, restErr = 0, worstJump = 0
  for (let run = 0; run < RUNS; run++) {
    const filter = make()
    let peak = -Infinity, last = null
    for (let i = 0; i < 6 * FPS; i++) {
      const t = i / FPS
      const real = truth(t)
      const spike = rand() < SPIKE_RATE ? (rand() < 0.5 ? -1 : 1) * (20 + 20 * rand()) : 0
      const out = filter(real + NOISE_SD * gauss() + spike, t * 1000)
      if (out === null) continue
      const err = out - real
      if (t > 2.5 && t < 3.5) (holdSq += err * err), holdN++
      if ((t > 0.5 && t < 2) || (t > 3.5 && t < 5)) (moveSq += err * err), moveN++
      if (t > 2 && t < 3.5) peak = Math.max(peak, out)
      if (last !== null && t > 2.5 && t < 3.5) worstJump = Math.max(worstJump, Math.abs(out - last))
      last = out
      if (t > 5.8) restErr += Math.abs(err) / (0.2 * FPS * RUNS)
    }
    peakErr += Math.abs(peak - 140) / RUNS
  }
  rows.push({
    filter: name,
    'still: error': `${Math.sqrt(holdSq / holdN).toFixed(2)}°`,
    'still: biggest step': `${worstJump.toFixed(1)}°`,
    'moving: error (lag)': `${Math.sqrt(moveSq / moveN).toFixed(1)}°`,
    'peak read vs 140°': `±${peakErr.toFixed(1)}°`,
    'back at rest': `${restErr.toFixed(1)}°`,
  })
}
console.table(rows)
