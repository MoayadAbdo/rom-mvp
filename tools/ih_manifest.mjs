// InterHand2.6M pictures as a harness manifest: every downloaded picture of a one-hand pose, with the
// hand's 21 points in the picture (pixels) and in the camera's 3D frame (metres), MediaPipe order.
// Usage: node tools/ih_manifest.mjs <interhand dir> <split> <images subdir> <out manifest.json>
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [dir, split, imagesSub, out] = process.argv.slice(2)
const joints = JSON.parse(readFileSync(join(dir, 'annotations', `InterHand2.6M_${split}_joint_3d.json`), 'utf8'))
const cams = JSON.parse(readFileSync(join(dir, 'annotations', `InterHand2.6M_${split}_camera.json`), 'utf8'))

// InterHand per hand: 0-3 thumb tip→base, 4-7 index tip→base, ... 16-19 little, 20 wrist (left hand +21).
// MediaPipe: 0 wrist, then each finger base→tip.
const TO_MP = [20, 3, 2, 1, 0, 7, 6, 5, 4, 11, 10, 9, 8, 15, 14, 13, 12, 19, 18, 17, 16]

const imagesRoot = join(dir, imagesSub)
const items = []
for (const capDir of readdirSync(imagesRoot)) {
  const capture = capDir.replace('Capture', '')
  const camera = cams[capture]
  for (const seq of readdirSync(join(imagesRoot, capDir))) {
    if (!/^0[01]\d\d_/.test(seq)) continue
    for (const camDir of readdirSync(join(imagesRoot, capDir, seq))) {
      const cam = camDir.replace('cam', '')
      if (!camera.campos[cam]) continue
      const R = camera.camrot[cam]
      const T = camera.campos[cam]
      const [fx, fy] = camera.focal[cam]
      const [cx, cy] = camera.princpt[cam]
      for (const file of readdirSync(join(imagesRoot, capDir, seq, camDir))) {
        const frame = file.match(/image(\d+)\.jpg$/)?.[1]
        const ann = frame && joints[capture]?.[String(Number(frame))]
        if (!ann || ann.seq !== seq) continue
        const side = ann.hand_type
        if (side !== 'right' && side !== 'left') continue
        const base = side === 'right' ? 0 : 21
        const idx = TO_MP.map((i) => i + base)
        if (!idx.every((i) => ann.joint_valid[i] && ann.joint_valid[i][0] !== 0 && ann.joint_valid[i] !== 0)) continue
        const xyz = idx.map((i) => {
          const w = ann.world_coord[i].map((v, k) => v - T[k])
          return R.map((row) => (row[0] * w[0] + row[1] * w[1] + row[2] * w[2]) / 1000)
        })
        if (!xyz.every((p) => p[2] > 0.1)) continue
        const uv = xyz.map(([x, y, z]) => [(fx * x) / z + cx, (fy * y) / z + cy])
        items.push({ file: join(imagesSub, capDir, seq, camDir, file), split, side, capture, seq, frame: Number(frame), cam, uv, xyz })
      }
    }
  }
}
if (!existsSync(dir)) throw new Error('no dir')
writeFileSync(out, JSON.stringify(items))
console.log(`${items.length} pictures, ${new Set(items.map((i) => `${i.capture}/${i.seq}/${i.frame}`)).size} hand poses`)
