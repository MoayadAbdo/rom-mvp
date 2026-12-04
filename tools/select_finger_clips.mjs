// Picks FreiHAND pictures for still-finger clips, in the app's recommended setups:
//   thumb  = fingers seen within 30° of side-on, from the thumb side (index and middle finger)
//   little = the same from the little-finger side (ring and little finger)
//   palm   = palm within 30° of facing the camera (thumb)
// Each picture is used twice (two shaky clips with different shake), for repeatability.
// Usage: node tools/select_finger_clips.mjs <freihand dir> <out dir> [per group] [frames]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { handView, pictureNumber, JOINTS, trueBend } from './freihand_fingers.mjs'

const [dir, outDir, perGroup = '30', frames = '240'] = process.argv.slice(2)
const manifest = JSON.parse(readFileSync(`${dir}/manifest.json`, 'utf8'))
const bend = (item, name) => trueBend(item.xyz, name, JOINTS[name])
const GROUPS = {
  thumb: { keep: (v) => v.fingers < 30 && v.fromIndexSide, spreadBy: (it) => bend(it, 'index PIP') + bend(it, 'middle PIP') },
  little: { keep: (v) => v.fingers < 30 && !v.fromIndexSide, spreadBy: (it) => bend(it, 'ring PIP') + bend(it, 'little PIP') },
  palm: { keep: (v) => v.palm < 30, spreadBy: (it) => bend(it, 'thumb MP') + bend(it, 'thumb IP') },
}

const clips = []
for (const [group, { keep, spreadBy }] of Object.entries(GROUPS)) {
  const pool = manifest.filter((it) => keep(handView(it.xyz))).sort((a, b) => spreadBy(a) - spreadBy(b))
  const n = Math.min(Number(perGroup), pool.length)
  // Evenly through the pool, sorted by bend: straight and bent fingers both get clips.
  const picked = Array.from({ length: n }, (_, i) => pool[Math.floor(((i + 0.5) * pool.length) / n)])
  for (const item of picked) {
    for (const repeat of [0, 1]) {
      clips.push({ name: `${group}-${pictureNumber(item.file)}-${repeat}`, file: item.file, dir: 'freihand', group, repeat, frames: Number(frames), fps: 30 })
    }
  }
  console.log(`${group}: ${n} of ${pool.length} pictures`)
}
mkdirSync(outDir, { recursive: true })
writeFileSync(`${outDir}/sequences.json`, JSON.stringify(clips, null, 1))
console.log(`${clips.length} clips → ${outDir}/sequences.json`)
