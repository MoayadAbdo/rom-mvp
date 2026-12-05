// Why pictures of each hand-test step weren't read: hand not found, or which fix the app asked for.
// Usage: node tools/ih_why.mjs <manifest.json> <result.json>[,<more>]
import { readFileSync } from 'node:fs'
import { stepsShown, trueBends, trueView } from './ih_truth.mjs'
const [manifestPath, files] = process.argv.slice(2)
const truthOf = new Map(JSON.parse(readFileSync(manifestPath, 'utf8')).map((m) => [m.file, m]))
const rows = files.split(',').flatMap((p) => JSON.parse(readFileSync(p, 'utf8')).data)
const by = {}
for (const row of rows) {
  const m = truthOf.get(row.file)
  if (!m) continue
  const view = trueView(m.xyz, m.side)
  for (const s of stepsShown(trueBends(m.xyz, m.side), view)) {
    const tilt = s.own[0].startsWith('thumb') ? view.palm : view.fingers
    const bin = tilt < 20 ? 'view 0-20' : tilt < 45 ? 'view 20-45' : 'view 45+'
    const k = `${s.id} | ${bin}`
    by[k] ??= { n: 0, why: {} }
    by[k].n++
    const why = !row.pts ? 'not found' : row.steps[s.appStep].ok ? 'read' : row.steps[s.appStep].fix
    by[k].why[why] = (by[k].why[why] ?? 0) + 1
  }
}
for (const [k, v] of Object.entries(by).sort()) console.log(k.padEnd(36), v.n, Object.entries(v.why).sort((a, b) => b[1] - a[1]).map(([w, c]) => `${w}: ${Math.round((100 * c) / v.n)}%`).join('; '))
