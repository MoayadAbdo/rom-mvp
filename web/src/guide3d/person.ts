import { BufferAttribute, Color, MeshStandardMaterial, type Object3D, type SkinnedMesh, SRGBColorSpace, type Texture, TextureLoader } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { COLORS, partOf } from './palette'
import { hairMaterial, highlightedSkin, type SkinMaps } from './skinMaterial'

const AT = `${import.meta.env.BASE_URL}guide3d/`
export const MODEL_URL = `${AT}person.glb`

/**
 * The model, and its photo textures (skin null if it didn't load: the person is then drawn in flat
 * colours). The surface detail maps are optional; the colour texture alone still looks right.
 */
export interface PersonTemplate {
  scene: Object3D
  skin: SkinMaps | null
  /** Hair cards and lashes, for avatars that have them. */
  hair: Texture | null
}

let template: Promise<PersonTemplate> | null = null

/** Colour pictures are sRGB; normal and surface maps hold plain numbers. */
const texture = (url: string, color: boolean) =>
  new TextureLoader()
    .loadAsync(url)
    .then((t) => {
      if (color) t.colorSpace = SRGBColorSpace
      t.anisotropy = 8
      return t
    })
    .catch(() => null)

async function loadTemplate(url: string): Promise<PersonTemplate> {
  const [gltf, color, normal, surface] = await Promise.all([
    new GLTFLoader().loadAsync(url),
    texture(`${AT}skin.webp`, true),
    texture(`${AT}normal.webp`, false),
    texture(`${AT}surface.webp`, false),
  ])
  let hasHair = false
  gltf.scene.traverse((o) => (hasHair ||= o.name === 'hair'))
  const hair = hasHair ? await texture(`${AT}hair.webp`, true) : null
  const textured = color !== null && (!hasHair || hair !== null)
  return { scene: gltf.scene, skin: color && textured ? { color, normal, surface } : null, hair: textured ? hair : null }
}

/** The model is fetched once and shared; each guide gets its own copy. A failed load can be retried. */
export function loadPersonTemplate(url = MODEL_URL): Promise<PersonTemplate> {
  if (!template) {
    template = loadTemplate(url)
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

export function createPerson(source: PersonTemplate): Person {
  const root = clone(source.scene)
  const meshes = new Map<string, SkinnedMesh>()
  root.traverse((o) => {
    if ((o as SkinnedMesh).isSkinnedMesh) meshes.set(o.name, o as SkinnedMesh)
  })
  const mesh = meshes.get('person')
  if (!mesh) throw new Error('The guide model has no skinned mesh')
  mesh.geometry = mesh.geometry.clone()
  // The skinned outline changes with the pose; its rest-pose bounds would cull a raised arm.
  mesh.frustumCulled = false
  mesh.castShadow = mesh.receiveShadow = true
  const textured = source.skin !== null && mesh.geometry.getAttribute('uv') !== undefined
  const hair = meshes.get('hair')
  if (hair) {
    hair.visible = textured && source.hair !== null
    hair.frustumCulled = false
    hair.castShadow = true
    if (hair.visible) hair.material = hairMaterial(source.hair!)
  }
  return textured ? photoPerson(root, mesh, source.skin!, hair) : flatPerson(root, mesh)
}

/** How much each vertex moves with these bones, 0–1 (faded where it shares the skin with others). */
function boneShare(mesh: SkinnedMesh, boneNames: string[]): Float32Array {
  const wanted = new Set(boneNames.map((n) => mesh.skeleton.bones.findIndex((b) => b.name === n)))
  const index = mesh.geometry.getAttribute('skinIndex')
  const weight = mesh.geometry.getAttribute('skinWeight')
  const share = new Float32Array(index.count)
  for (let i = 0; i < index.count; i++) {
    let w = 0
    for (let k = 0; k < 4; k++) if (wanted.has(index.getComponent(i, k))) w += weight.getComponent(i, k)
    share[i] = Math.max(0, Math.min(1, (w - 0.25) / 0.5))
  }
  return share
}

/** The photo-textured person (skin, clothes, face and hair from the model's own pictures). */
function photoPerson(root: Object3D, mesh: SkinnedMesh, skin: SkinMaps, hair: SkinnedMesh | undefined): Person {
  const highlight = new BufferAttribute(new Float32Array(mesh.geometry.getAttribute('position').count), 1)
  mesh.geometry.setAttribute('highlight', highlight)
  const material = highlightedSkin(skin, COLORS.arm)
  mesh.material = material
  return {
    root,
    mesh,
    highlight(boneNames) {
      highlight.array.set(boneShare(mesh, boneNames))
      highlight.needsUpdate = true
    },
    dispose() {
      mesh.geometry.dispose()
      material.dispose()
      if (hair?.visible) (hair.material as MeshStandardMaterial).dispose()
    },
  }
}

/** The person in flat part colours (when the photo textures didn't load). */
function flatPerson(root: Object3D, mesh: SkinnedMesh): Person {
  const base = partColors(mesh)
  const colors = new BufferAttribute(base.slice(), 3)
  mesh.geometry.setAttribute('color', colors)
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0 })
  mesh.material = material
  const amber = new Color(COLORS.arm).toArray()

  return {
    root,
    mesh,
    highlight(boneNames) {
      const share = boneShare(mesh, boneNames)
      for (let i = 0; i < share.length; i++) {
        for (let c = 0; c < 3; c++) colors.array[i * 3 + c] = base[i * 3 + c] + (amber[c] - base[i * 3 + c]) * share[i]
      }
      colors.needsUpdate = true
    },
    dispose() {
      mesh.geometry.dispose()
      material.dispose()
    },
  }
}
