// How steady InterHand's 3D truth is over a held pose: each joint's true bend frame to frame
// (5 fps, train split, same pose), an upper bound on the truth's own noise (real small moves count too).
// Usage: node tools/ih_truth_noise.mjs <manifest.json>
import { readFileSync } from 'node:fs'
import { stepsShown, trueBends, trueView } from './ih_truth.mjs'
const items = JSON.parse(readFileSync(process.argv[2], 'utf8'))
const byPose = new Map()
for (const m of items) {
  const k = `${m.split}/${m.capture}/${m.seq}`
  if (!byPose.has(k)) byPose.set(k, new Map())
  byPose.get(k).set(m.frame, m) // one camera per frame is enough: the truth is the same 3D for all
}
const med = (xs) => [...xs].sort((a, b) => a - b)[xs.length >> 1]
const steps = {}
for (const frames of byPose.values()) {
  const fs = [...frames.values()].sort((a, b) => a.frame - b.frame)
  for (let i = 1; i < fs.length; i++) {
    const a = trueBends(fs[i - 1].xyz, fs[i - 1].side)
    const b = trueBends(fs[i].xyz, fs[i].side)
    const ids = stepsShown(a, { ...trueView(fs[i - 1].xyz, fs[i - 1].side), fromIndexSide: true, palmToCamera: true }).map((s) => s.id)
    const ids2 = stepsShown(b, { ...trueView(fs[i].xyz, fs[i].side), fromIndexSide: true, palmToCamera: true }).map((s) => s.id)
    for (const id of ids.filter((x) => ids2.includes(x))) {
      const own = stepsShown(a, { fromIndexSide: true, palmToCamera: true }).concat(stepsShown(a, { fromIndexSide: false, palmToCamera: true })).find((s) => s.id === id).own
      for (const k of own) (steps[`${id} ${k}`] ??= []).push(Math.abs(b[k] - a[k]))
    }
  }
}
console.log('| Step, joint | Frame pairs | Truth change frame to frame (median) | 90th |')
console.log('|---|---|---|---|')
for (const [k, xs] of Object.entries(steps)) console.log(`| ${k} | ${xs.length} | ${med(xs).toFixed(1)}° | ${[...xs].sort((p, q) => p - q)[Math.floor(xs.length * 0.9)].toFixed(1)}° |`)
