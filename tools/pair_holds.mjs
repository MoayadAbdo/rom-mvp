import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
const require = createRequire(process.cwd() + '/x.js')
const { RomSession } = require('./web/build-tests/features/rom/RomSession.js')
const LIM = { maxStart: 60, minChange: 30, minEndAlone: 60 }
const load = (p) => Object.fromEntries(JSON.parse(readFileSync(p, 'utf8')).data.map((s) => [s.name, s]))
function reading(seq) {
  const s0 = new RomSession({ holds: 'new' }); s0.begin([seq.side], LIM)
  for (let i = 0; i < seq.frames.length; i++) {
    const f = seq.frames[i], t = (i * 1000) / 30
    const a = f.angle2d !== undefined && f.visibility >= 0.5 ? f.angle2d : null
    let s = s0.update(a, true, t)
    if (s.phase === 'step' && seq.label >= 60 && s.steps[s.stepIndex].pose === 'start') { s0.skip(); s = s0.update(a, true, t) }
    if (s.phase === 'celebrate') return s.lastReading
  }
  return null
}
const frameErr = (seq) => { const e = seq.frames.filter((f) => f.angle2d !== undefined && f.visibility >= 0.5).map((f) => Math.abs(f.angle2d - seq.label)); return e.length ? e.reduce((a, b) => a + b, 0) / e.length : null }
const A = load(process.argv[2]), B = load(process.argv[3])
let seed = 5; const rand = () => ((seed = (seed * 1664525 + 1013904223) % 2 ** 32) / 2 ** 32)
const mean = (x) => x.reduce((a, b) => a + b, 0) / x.length
for (const [name, fn] of [['reading', (s) => { const r = reading(s); return r === null ? null : Math.abs(r - s.label) }], ['every frame', frameErr]]) {
  const d = [], ea = [], eb = []
  for (const k of Object.keys(A)) { if (!B[k]) continue; const a = fn(A[k]), b = fn(B[k]); if (a === null || b === null) continue; d.push(b - a); ea.push(a); eb.push(b) }
  const boots = []; for (let i = 0; i < 2000; i++) boots.push(mean(d.map(() => d[Math.floor(rand() * d.length)]))); boots.sort((x, y) => x - y)
  console.log(`${name}: ${d.length} clips  192x256 ${mean(ea).toFixed(2)}°  384x288 ${mean(eb).toFixed(2)}°  change ${mean(d) >= 0 ? '+' : ''}${mean(d).toFixed(2)}° (95% ${boots[50].toFixed(2)} to ${boots[1949].toFixed(2)})  384 better on ${d.filter((x) => x < 0).length}/${d.length}`)
}
