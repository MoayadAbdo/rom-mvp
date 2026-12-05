// The thumb-bend step's "keep your thumb flat" check (thumbFlat.ts) on InterHand: each person and
// camera's straight-thumb bone lengths come from the open-palm pictures of the same capture and
// camera (the app learns them in the open-palm step), then bent-thumb pictures with a bone under 65%
// of its straight length are refused. Error of the thumb readings with and without the check.
// Usage: node tools/ih_flat_thumb.mjs <manifest.json> <result.json>
import { readFileSync } from 'node:fs'
import { PERSON, stepsShown, trueBends, trueView } from './ih_truth.mjs'
const [mPath, rPath] = process.argv.slice(2)
const truthOf = new Map(JSON.parse(readFileSync(mPath, 'utf8')).map((m) => [m.file, m]))
const rows = JSON.parse(readFileSync(rPath, 'utf8')).data
const SHORTEST = 0.65
const med = (xs) => [...xs].sort((a, b) => a - b)[xs.length >> 1]
const straight = new Map()
const bent = []
for (const r of rows) {
  const m = truthOf.get(r.file)
  if (!m || !r.pts) continue
  const shown = stepsShown(trueBends(m.xyz, m.side), trueView(m.xyz, m.side)).map((s) => s.id)
  const cam = `${m.split}/${m.capture}/${m.cam}/${m.side}`
  if (shown.includes('open-palm') && r.steps['open-palm'].ok && r.steps['open-palm'].thumbBones) (straight.get(cam) ?? straight.set(cam, []).get(cam)).push(r.steps['open-palm'].thumbBones)
  if (shown.includes('thumb-bend') && r.steps['thumb-bend'].ok) bent.push({ r, m, cam, t: trueBends(m.xyz, m.side) })
}
const out = { all: { mp: [], ip: [] }, kept: { mp: [], ip: [] }, refused: { mp: [], ip: [] } }
let paired = 0
for (const { r, m, cam, t } of bent) {
  const s = straight.get(cam)
  if (!s) continue
  paired++
  const ref = [0, 1, 2].map((i) => med(s.map((b) => b[i])))
  const bones = r.steps['thumb-bend'].thumbBones
  const toward = bones.some((b, i) => b < SHORTEST * ref[i])
  for (const [k, key] of [['mp', 'thumb-mp'], ['ip', 'thumb-ip']]) {
    const e = Math.abs(r.steps['thumb-bend'].angles[key] - t[key])
    if (!Number.isFinite(e)) continue
    out.all[k].push(e)
    out[toward ? 'refused' : 'kept'][k].push(e)
  }
}
const line = (xs) => `${med(xs).toFixed(1)}°, ${Math.round((100 * xs.filter((e) => e < 9).length) / xs.length)}% under 9° (${xs.length})`
console.log(`thumb-bend pictures with a straight-thumb reference from the same camera: ${paired}`)
for (const g of ['all', 'kept', 'refused']) console.log(`${g.padEnd(8)} MP ${line(out[g].mp)} | IP ${line(out[g].ip)}`)
