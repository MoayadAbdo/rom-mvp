// Keeps the InterHand pictures that can stand for a hand-test step: the step's pose (from the 3D
// labels), the step's side of the hand toward the camera within 50° (the app's view check lets
// through up to about 45°), the whole hand in the picture, and not tiny (wrist → middle knuckle ≥ 30 px).
// Usage: node tools/ih_select.mjs <manifest.json> [more manifests...] <out.json>
import { readFileSync, writeFileSync } from 'node:fs'
import { stepsShown, trueBends, trueView } from './ih_truth.mjs'

const args = process.argv.slice(2)
const out = args.pop()
const kept = []
for (const path of args) {
  for (const m of JSON.parse(readFileSync(path, 'utf8'))) {
    const view = trueView(m.xyz, m.side)
    const steps = stepsShown(trueBends(m.xyz, m.side), view).filter((s) => (s.own[0].startsWith('thumb') ? view.palm : view.fingers) < 50)
    const size = Math.hypot(m.uv[9][0] - m.uv[0][0], m.uv[9][1] - m.uv[0][1])
    const inside = m.uv.every(([x, y]) => x > 2 && y > 2 && x < 332 && y < 510)
    if (steps.length && size >= 30 && inside) kept.push(m)
  }
}
// One camera's pictures together, in time order (for video mode).
kept.sort((a, b) => `${a.split}/${a.capture}/${a.seq}/${a.cam}`.localeCompare(`${b.split}/${b.capture}/${b.seq}/${b.cam}`) || a.frame - b.frame)
writeFileSync(out, JSON.stringify(kept))
console.log(`${kept.length} pictures kept`)
