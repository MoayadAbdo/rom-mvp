// Seeds for following the hand as the app's video mode does. MediaPipe's palm finder misses most
// edge-on hands in InterHand's stills, but in the app the hand is found once and then followed from
// frame to frame. So each picture gets a "previous frame": the same moment seen by the nearest
// other camera where MediaPipe did find the hand (its view of the hand closest to this one).
// Usage: node tools/ih_seed.mjs <manifest.json> <result.json of a framed MediaPipe run> <out manifest.json>
import { readFileSync, writeFileSync } from 'node:fs'

const [manifestPath, resultPath, out] = process.argv.slice(2)
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
const found = new Map(JSON.parse(readFileSync(resultPath, 'utf8')).data.filter((r) => r.pts).map((r) => [r.file, r]))

const sub = (a, b) => a.map((v, i) => v - b[i])
const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0)
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const unit = (a) => a.map((v) => v / Math.hypot(...a))
/** Where the camera sits, seen from the hand: the unit vector hand → camera in the hand's own frame. */
function cameraInHand(xyz) {
  const up = unit(sub(xyz[9], xyz[0]))
  const across = unit(sub(xyz[5], xyz[17]))
  const normal = unit(cross(across, up))
  const side = cross(up, normal)
  const toCamera = unit(xyz[9].map((v) => -v))
  return [dot(toCamera, up), dot(toCamera, side), dot(toCamera, normal)]
}

// Every picture of the same moment (one pose frame), from the full manifests the selection came from.
const all = process.argv[5] ? process.argv.slice(5).flatMap((p) => JSON.parse(readFileSync(p, 'utf8'))) : manifest
const byMoment = new Map()
for (const m of all) {
  if (!found.has(m.file)) continue
  const k = `${m.split}/${m.capture}/${m.seq}/${m.frame}`
  if (!byMoment.has(k)) byMoment.set(k, [])
  byMoment.get(k).push(m)
}
let seeded = 0
const items = manifest.map((m) => {
  const others = (byMoment.get(`${m.split}/${m.capture}/${m.seq}/${m.frame}`) ?? []).filter((o) => o.cam !== m.cam)
  if (!others.length) return m
  const me = cameraInHand(m.xyz)
  const best = others.map((o) => ({ o, gap: (Math.acos(Math.min(1, dot(me, cameraInHand(o.xyz)))) * 180) / Math.PI })).sort((a, b) => a.gap - b.gap)[0]
  seeded++
  return { ...m, seed: { file: best.o.file, uv: best.o.uv, gap: Math.round(best.gap) } }
})
writeFileSync(out, JSON.stringify(items))
const gaps = items.filter((i) => i.seed).map((i) => i.seed.gap).sort((a, b) => a - b)
console.log(`${seeded}/${items.length} pictures seeded; view gap to the seed camera: median ${gaps[gaps.length >> 1]}°, 90th ${gaps[Math.floor(gaps.length * 0.9)]}°`)
