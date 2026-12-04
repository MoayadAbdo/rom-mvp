import { BufferAttribute, Color, MeshStandardMaterial, type Object3D, type SkinnedMesh } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { COLORS, partOf } from './palette'

export const MODEL_URL = `${import.meta.env.BASE_URL}guide3d/person.glb`

let template: Promise<Object3D> | null = null

/** The model is fetched once and shared; each guide gets its own copy. A failed load can be retried. */
export function loadPersonTemplate(url = MODEL_URL): Promise<Object3D> {
  if (!template) {
    template = new GLTFLoader().loadAsync(url).then((gltf) => gltf.scene)
    template.catch(() => (template = null))
  }
  return template
}

export interface Person {
  root: Object3D
  mesh: SkinnedMesh
  /** Colours the parts these bones move in amber, fading where they share the skin with others. */
  highlight(boneNames: string[]): void
  dispose(): void
}

/**
 * Part colours from the key colours stored in the model. On the head the key's alpha says how much
 * is skin (255) or hair (0), so the hairline blends smoothly.
 */
function partColors(mesh: SkinnedMesh): Float32Array {
  const keys = mesh.geometry.getAttribute('color')
  const colors = new Float32Array(keys.count * 3)
  const hair = new Color(COLORS.hair)
  const c = new Color()
  for (let i = 0; i < keys.count; i++) {
    const part = partOf(keys.getX(i) * 255, keys.getY(i) * 255, keys.getZ(i) * 255)
    c.set(COLORS[part])
    if (part === 'skin' && keys.itemSize === 4) c.lerp(hair, 1 - keys.getW(i))
    colors.set([c.r, c.g, c.b], i * 3)
  }
  return colors
}

export function createPerson(source: Object3D): Person {
  const root = clone(source)
  let found: SkinnedMesh | null = null
  root.traverse((o) => {
    if ((o as SkinnedMesh).isSkinnedMesh) found = o as SkinnedMesh
  })
  if (!found) throw new Error('The guide model has no skinned mesh')
  const mesh: SkinnedMesh = found
  mesh.geometry = mesh.geometry.clone()
  const base = partColors(mesh)
  const colors = new BufferAttribute(base.slice(), 3)
  mesh.geometry.setAttribute('color', colors)
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0 })
  mesh.material = material
  // The skinned outline changes with the pose; its rest-pose bounds would cull a raised arm.
  mesh.frustumCulled = false
  const amber = new Color(COLORS.arm).toArray()

  return {
    root,
    mesh,
    highlight(boneNames) {
      const wanted = new Set(boneNames.map((n) => mesh.skeleton.bones.findIndex((b) => b.name === n)))
      const index = mesh.geometry.getAttribute('skinIndex')
      const weight = mesh.geometry.getAttribute('skinWeight')
      for (let i = 0; i < index.count; i++) {
        let w = 0
        for (let k = 0; k < 4; k++) if (wanted.has(index.getComponent(i, k))) w += weight.getComponent(i, k)
        const t = Math.max(0, Math.min(1, (w - 0.25) / 0.5))
        for (let c = 0; c < 3; c++) colors.array[i * 3 + c] = base[i * 3 + c] + (amber[c] - base[i * 3 + c]) * t
      }
      colors.needsUpdate = true
    },
    dispose() {
      mesh.geometry.dispose()
      material.dispose()
    },
  }
}
