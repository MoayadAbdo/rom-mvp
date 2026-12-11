// Builds web/public/guide3d/person.glb from a Microsoft Rocketbox avatar (MIT licence).
// Local helper, run once by hand (needs cwebp for the textures: brew install webp):
//   node convert-model.mjs <avatar dir> <out.glb> [debug dir]
//   node convert-model.mjs <avatar dir> <out.glb> --textured <texture dir>
//     also writes the photo textures (see textures.mjs): skin, normal and surface atlases with the
//     body and head side by side, and the hair cards' see-through texture if the avatar has them
// The avatar dir is named after the avatar and holds <name>.fbx and <prefix>_{body,head}_*.tga
// (github.com/microsoft/Microsoft-Rocketbox, Assets/Avatars/.../<name>: Export/ and Textures/).
// The app uses Professions/Sports_Male_04; avatars.mjs holds each avatar's part colour rules.
// The debug dir gets part maps over the textures, to check the colour rules by eye.
// What it does:
// - keeps the high-detail body mesh; the hair cards and lashes become a second mesh (textured only)
// - folds the face bones into the head bone (the guide never moves the face)
// - stores flat colours per part (skin, shirt, shorts, shoes, hair) as vertex colours, for when
//   the textures don't load; the app maps them to its own palette
// - stores the model in metres, with small vertex formats
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { basename, join } from 'node:path'
import { BODY_RULES, headPart, PARTS, skinShare } from './avatars.mjs'
import { writeTextures } from './textures.mjs'
import { readTga, shrink, writePng } from './tga.mjs'

// three's loaders expect a browser; the FBX parse only needs these stubs (textures are not loaded).
globalThis.document = { createElementNS: () => ({ addEventListener() {}, removeEventListener() {}, style: {} }) }
globalThis.self = globalThis
globalThis.FileReader = class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((b) => {
      this.result = b
      this.onloadend?.()
    })
  }
}
const THREE = await import('../../web/node_modules/three/build/three.module.js')
const { FBXLoader } = await import('../../web/node_modules/three/examples/jsm/loaders/FBXLoader.js')
const { GLTFExporter } = await import('../../web/node_modules/three/examples/jsm/exporters/GLTFExporter.js')
const { mergeVertices } = await import('../../web/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js')

const args = process.argv.slice(2)
const texturedAt = args.indexOf('--textured')
const textureDir = texturedAt >= 0 ? args[texturedAt + 1] : null
const [dir, out, debugDir] = texturedAt >= 0 ? [args[0], args[1], null] : args

const name = basename(dir)
const prefix = readdirSync(dir).map((f) => f.match(/^(\w+)_body_color\.tga$/)?.[1]).find(Boolean)
if (!prefix) throw new Error(`no <prefix>_body_color.tga in ${dir}`)
const bodyPart = BODY_RULES[name]
if (!bodyPart) throw new Error(`no part colour rules for ${name} in avatars.mjs`)

const fbxBuf = readFileSync(join(dir, `${name}.fbx`))
const root = new FBXLoader().parse(fbxBuf.buffer.slice(fbxBuf.byteOffset, fbxBuf.byteOffset + fbxBuf.byteLength), '')
root.updateMatrixWorld(true)
let mesh = null
root.traverse((o) => {
  if (o.isSkinnedMesh && o.name.includes('hipoly')) mesh = o
})
if (!mesh) throw new Error('no hipoly skinned mesh')

const tex = {
  body: shrink(readTga(readFileSync(join(dir, `${prefix}_body_color.tga`))), 4),
  head: shrink(readTga(readFileSync(join(dir, `${prefix}_head_color.tga`))), 4),
}

/** Average colour around a UV point (3×3 texels at 512 px). FBX UVs have v = 0 at the bottom. */
function sample(img, u, v) {
  const x0 = Math.min(img.width - 1, Math.max(0, Math.round(u * (img.width - 1))))
  const y0 = Math.min(img.height - 1, Math.max(0, Math.round((1 - v) * (img.height - 1))))
  const s = [0, 0, 0]
  let n = 0
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++) {
      const x = Math.min(img.width - 1, Math.max(0, x0 + dx))
      const y = Math.min(img.height - 1, Math.max(0, y0 + dy))
      const o = (y * img.width + x) * 4
      s[0] += img.data[o]
      s[1] += img.data[o + 1]
      s[2] += img.data[o + 2]
      n++
    }
  return s.map((c) => c / n / 255)
}

const eyes = ['Bip01_LEye', 'Bip01_REye'].map((n) => new THREE.Vector3().setFromMatrixPosition(root.getObjectByName(n).matrixWorld).multiplyScalar(0.01))

const g = mesh.geometry
// The FBX mesh is Z-up and turned upright by its bind matrix; bake that in (Y-up, metres).
const pos = g.attributes.position.clone().applyMatrix4(new THREE.Matrix4().makeScale(0.01, 0.01, 0.01).multiply(mesh.bindMatrix))
const nor = g.attributes.normal.clone().applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(mesh.bindMatrix))
const uv = g.attributes.uv
const si = g.attributes.skinIndex
const sw = g.attributes.skinWeight
const matNames = [].concat(mesh.material).map((m) => m.name)
const groupOf = (vertex) => g.groups.find((gr) => vertex >= gr.start && vertex < gr.start + gr.count)

// Face bones fold into the head; the kept bones keep their order.
const bones = mesh.skeleton.bones
const head = bones.findIndex((b) => b.name === 'Bip01_Head')
const isFace = (b) => {
  for (let p = b.parent; p; p = p.parent) if (p === bones[head]) return true
  return false
}
const kept = bones.map((b, i) => i).filter((i) => !isFace(bones[i]))
const newIndex = new Map(kept.map((oldI, newI) => [oldI, newI]))
const headNew = newIndex.get(head)

const outPos = []
const outNor = []
const outCol = []
const outUv = []
const outJoint = []
const outWeight = []
const hair = { pos: [], nor: [], uv: [], joint: [], weight: [] }
const counts = {}

/** Joints of one vertex: fold face bones into the head, merge duplicates, keep the 4 largest, sum to 255. */
function jointsOf(i, joints, weights) {
  const w = new Map()
  for (let c = 0; c < 4; c++) {
    const weight = sw.getComponent(i, c)
    if (weight <= 0) continue
    const j = newIndex.has(si.getComponent(i, c)) ? newIndex.get(si.getComponent(i, c)) : headNew
    w.set(j, (w.get(j) ?? 0) + weight)
  }
  const top = [...w.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4)
  const total = top.reduce((s, [, x]) => s + x, 0)
  const q = top.map(([j, x]) => [j, Math.round((x / total) * 255)])
  q[0][1] += 255 - q.reduce((s, [, x]) => s + x, 0)
  while (q.length < 4) q.push([0, 0])
  for (const [j, x] of q) {
    joints.push(j)
    weights.push(x)
  }
}

for (let t = 0; t < pos.count; t += 3) {
  const mat = matNames[groupOf(t).materialIndex]
  if (mat.includes('opacity')) {
    // hair cards and lashes need their see-through texture: kept only with the textures
    if (textureDir) {
      for (let k = 0; k < 3; k++) {
        const i = t + k
        hair.pos.push(pos.getX(i), pos.getY(i), pos.getZ(i))
        hair.nor.push(nor.getX(i), nor.getY(i), nor.getZ(i))
        hair.uv.push(uv.getX(i), uv.getY(i))
        jointsOf(i, hair.joint, hair.weight)
      }
    }
    continue
  }
  const img = mat.includes('head') ? tex.head : tex.body
  // Average the triangle's footprint: centroid, corners and edge midpoints.
  const us = [0, 1, 2].map((k) => uv.getX(t + k))
  const vs = [0, 1, 2].map((k) => uv.getY(t + k))
  const pts = [
    [(us[0] + us[1] + us[2]) / 3, (vs[0] + vs[1] + vs[2]) / 3],
    ...[0, 1, 2].map((k) => [us[k], vs[k]]),
    ...[0, 1, 2].map((k) => [(us[k] + us[(k + 1) % 3]) / 2, (vs[k] + vs[(k + 1) % 3]) / 2]),
  ]
  const avg = [0, 0, 0]
  for (const [pu, pv] of pts) sample(img, pu, pv).forEach((c, i) => (avg[i] += c / pts.length))
  const [cu, cv] = pts[0]
  const centre = new THREE.Vector3()
  for (let k = 0; k < 3; k++) centre.add(new THREE.Vector3(pos.getX(t + k), pos.getY(t + k), pos.getZ(t + k)).multiplyScalar(1 / 3))
  const eyeDistance = Math.min(...eyes.map((e) => e.distanceTo(centre)))
  let part = (mat.includes('head') ? headPart : bodyPart)(avg, cu, cv, centre.y, eyeDistance)
  // Hair and face skin share vertices: store how dark (hair) each corner is in the alpha channel
  // (255 = skin, 0 = hair), so the hairline blends instead of following the triangle edges.
  const blendHair = mat.includes('head') && (part === 'hair' || part === 'skin')
  if (blendHair) part = 'skin'
  counts[part] = (counts[part] ?? 0) + 1
  for (let k = 0; k < 3; k++) {
    const i = t + k
    outPos.push(pos.getX(i), pos.getY(i), pos.getZ(i))
    outNor.push(nor.getX(i), nor.getY(i), nor.getZ(i))
    outCol.push(...PARTS[part], blendHair ? skinShare(sample(img, uv.getX(i), uv.getY(i))) : 255)
    // one picture holds both textures: body on the left half, head on the right
    outUv.push((mat.includes('head') ? 0.5 : 0) + uv.getX(i) / 2, uv.getY(i))
    jointsOf(i, outJoint, outWeight)
  }
}
console.log('triangles per part', counts)

const geo = new THREE.BufferGeometry()
geo.setAttribute('position', new THREE.Float32BufferAttribute(outPos, 3))
geo.setAttribute('normal', new THREE.Float32BufferAttribute(outNor, 3))
geo.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(outCol), 4, true))
geo.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(outJoint), 4))
geo.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(outWeight), 4, true))
if (textureDir) geo.setAttribute('uv', new THREE.Float32BufferAttribute(outUv, 2))
const merged = mergeVertices(geo, 1e-3)
console.log('vertices', merged.attributes.position.count, 'triangles', merged.index.count / 3)

// Skeleton in metres: the FBX root carries no scale, so scale bone offsets and bind matrices.
const toMetres = new THREE.Matrix4().makeScale(0.01, 0.01, 0.01)
const fromMetres = new THREE.Matrix4().makeScale(100, 100, 100)
const face = bones.filter(isFace)
// The skeleton hangs from the FBX root's child (Bip01), which holds the body's offset and turn.
let skeletonRoot = bones[0]
while (skeletonRoot.parent && skeletonRoot.parent !== root) skeletonRoot = skeletonRoot.parent
const unskinned = []
for (let p = bones[0].parent; p && p !== root; p = p.parent) unskinned.push(p)
for (const o of [...kept.map((i) => bones[i]), ...unskinned]) o.position.multiplyScalar(0.01)
for (const b of face) b.removeFromParent()
const scaled = kept.filter((i) => Math.abs(bones[i].scale.x - 1) + Math.abs(bones[i].scale.y - 1) + Math.abs(bones[i].scale.z - 1) > 1e-3)
if (scaled.length) console.warn('bones with scale', scaled.map((i) => bones[i].name))
const boneInverses = kept.map((i) => {
  // a rigid bone transform in metres is S·W·S⁻¹, so its inverse is S·W⁻¹·S⁻¹
  return toMetres.clone().multiply(mesh.skeleton.boneInverses[i]).multiply(fromMetres)
})
const person = new THREE.SkinnedMesh(merged, new THREE.MeshStandardMaterial({ vertexColors: true, name: 'person' }))
person.name = 'person'
const scene = new THREE.Group()
scene.name = 'guide-person'
scene.add(skeletonRoot)
scene.add(person)
scene.updateMatrixWorld(true)
const skeleton = new THREE.Skeleton(kept.map((i) => bones[i]), boneInverses)
person.bind(skeleton, new THREE.Matrix4())
if (textureDir && hair.pos.length) {
  const hg = new THREE.BufferGeometry()
  hg.setAttribute('position', new THREE.Float32BufferAttribute(hair.pos, 3))
  hg.setAttribute('normal', new THREE.Float32BufferAttribute(hair.nor, 3))
  hg.setAttribute('uv', new THREE.Float32BufferAttribute(hair.uv, 2))
  hg.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(hair.joint), 4))
  hg.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(hair.weight), 4, true))
  const hairMesh = new THREE.SkinnedMesh(mergeVertices(hg, 1e-4), new THREE.MeshStandardMaterial({ name: 'hair' }))
  hairMesh.name = 'hair'
  scene.add(hairMesh)
  hairMesh.bind(skeleton, new THREE.Matrix4())
  console.log('hair triangles', hair.pos.length / 9)
}
if (textureDir) writeTextures(textureDir, { dir, prefix })

const glb = await new GLTFExporter().parseAsync(scene, { binary: true })
writeFileSync(out, Buffer.from(glb))
console.log('wrote', out, (glb.byteLength / 1024).toFixed(0), 'KB, bones', kept.length)

if (debugDir) {
  // Part map over the body texture, to check the colour rules by eye.
  mkdirSync(debugDir, { recursive: true })
  for (const [part, img, rule] of [['body', tex.body, bodyPart], ['head', tex.head, headPart]]) {
    const map = { width: img.width, height: img.height, data: new Uint8Array(img.data.length) }
    for (let y = 0; y < img.height; y++)
      for (let x = 0; x < img.width; x++) {
        const o = (y * img.width + x) * 4
        const rgb = [img.data[o] / 255, img.data[o + 1] / 255, img.data[o + 2] / 255]
        const c = rgb[0] + rgb[1] + rgb[2] < 0.06 ? [0, 0, 0] : PARTS[rule(rgb, x / img.width, 1 - y / img.height, 1, 1)]
        map.data.set([...c, 255], o)
      }
    writeFileSync(join(debugDir, `parts-${part}.png`), writePng(map, false))
  }
}
