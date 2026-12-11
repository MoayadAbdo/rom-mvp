import {
  Color,
  DataTexture,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshDepthMaterial,
  type Object3D,
  OrthographicCamera,
  PlaneGeometry,
  type Scene,
  ShaderMaterial,
  WebGLRenderTarget,
  type WebGLRenderer,
} from 'three'
import { HorizontalBlurShader } from 'three/examples/jsm/shaders/HorizontalBlurShader.js'
import { VerticalBlurShader } from 'three/examples/jsm/shaders/VerticalBlurShader.js'
import { COLORS } from './palette'

const SIZE = 2.6 // metres of floor covered, centred under the person
const RESOLUTION = 256
/** Things up to this height darken the floor, the lowest most. */
const REACH = 0.6
const DARKNESS = 1.5
const OPACITY = 0.7
const BLUR = 1.3

/** Fades the shadow out toward the edges of its square, so it never ends in a straight line. */
function edgeFade(): DataTexture {
  const n = 32
  const data = new Uint8Array(n * n * 4)
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const d = Math.max(Math.abs((x + 0.5) / n - 0.5), Math.abs((y + 0.5) / n - 0.5)) * 2 // 0 centre, 1 edge
      const t = Math.min(1, Math.max(0, (1 - d) / 0.35))
      data.fill(Math.round(255 * t * t * (3 - 2 * t)), (y * n + x) * 4, (y * n + x) * 4 + 4)
    }
  const texture = new DataTexture(data, n, n)
  texture.needsUpdate = true
  return texture
}

/**
 * Soft shadow where the person (and the chair, table, stand) meet the floor: the scene seen from
 * under the floor, nearer = darker, blurred. Drawn again with each picture, so it follows the pose.
 * After three.js's contact shadow example (webgl_shadow_contact).
 */
export class ContactShadow {
  readonly group = new Group()
  private readonly target = new WebGLRenderTarget(RESOLUTION, RESOLUTION)
  private readonly blurTarget = new WebGLRenderTarget(RESOLUTION, RESOLUTION)
  private readonly plane: Mesh<PlaneGeometry, MeshBasicMaterial>
  private readonly blurPlane: Mesh<PlaneGeometry, ShaderMaterial>
  private readonly camera = new OrthographicCamera(-SIZE / 2, SIZE / 2, SIZE / 2, -SIZE / 2, 0, REACH)
  /** The lowest surface over each spot counts (so a shin above the shoe doesn't lighten it). */
  private readonly depth = new MeshDepthMaterial()
  private readonly horizontal = new ShaderMaterial({ ...HorizontalBlurShader, depthTest: false })
  private readonly vertical = new ShaderMaterial({ ...VerticalBlurShader, depthTest: false })

  constructor() {
    this.target.texture.generateMipmaps = false
    this.blurTarget.texture.generateMipmaps = false
    const geometry = new PlaneGeometry(SIZE, SIZE).rotateX(Math.PI / 2)
    this.plane = new Mesh(
      geometry,
      new MeshBasicMaterial({ map: this.target.texture, alphaMap: edgeFade(), opacity: OPACITY, transparent: true, depthWrite: false }),
    )
    this.plane.renderOrder = 1
    this.plane.scale.y = -1 // the picture is taken from below, so it is upside down
    this.plane.position.y = 0.001
    this.blurPlane = new Mesh(geometry, this.horizontal)
    this.blurPlane.visible = false
    this.camera.rotation.x = Math.PI / 2
    this.camera.position.y = -0.03 // a little under the floor, so soles that dip into it still count
    this.group.add(this.plane, this.blurPlane, this.camera)
    const ink = new Color(COLORS.ink)
    this.depth.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        'gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );',
        `gl_FragColor = vec4( vec3( ${ink.r.toFixed(3)}, ${ink.g.toFixed(3)}, ${ink.b.toFixed(3)} ), ( 1.0 - fragCoordZ ) * ${DARKNESS.toFixed(2)} );`,
      )
    }
  }

  /** Redraws the shadow from what is in the scene now, leaving out `hidden` (things in the air). */
  update(renderer: WebGLRenderer, scene: Scene, hidden: Object3D[]) {
    const shown = hidden.map((o) => o.visible)
    hidden.forEach((o) => (o.visible = false))
    this.plane.visible = false
    const clearAlpha = renderer.getClearAlpha()
    const background = scene.background
    scene.background = null
    renderer.setClearAlpha(0)
    scene.overrideMaterial = this.depth
    renderer.setRenderTarget(this.target)
    renderer.clear()
    renderer.render(scene, this.camera)
    scene.overrideMaterial = null
    this.blur(renderer, BLUR)
    this.blur(renderer, BLUR * 0.4)
    renderer.setRenderTarget(null)
    renderer.setClearAlpha(clearAlpha)
    scene.background = background
    this.plane.visible = true
    hidden.forEach((o, i) => (o.visible = shown[i]))
  }

  dispose() {
    this.target.dispose()
    this.blurTarget.dispose()
    this.plane.geometry.dispose()
    this.plane.material.alphaMap?.dispose()
    this.plane.material.dispose()
    this.depth.dispose()
    this.horizontal.dispose()
    this.vertical.dispose()
  }

  /** One blur across and one along, back into the shadow picture. */
  private blur(renderer: WebGLRenderer, amount: number) {
    this.blurPlane.visible = true
    this.blurPlane.material = this.horizontal
    this.horizontal.uniforms.tDiffuse.value = this.target.texture
    this.horizontal.uniforms.h.value = amount / 256
    renderer.setRenderTarget(this.blurTarget)
    renderer.render(this.blurPlane, this.camera)
    this.blurPlane.material = this.vertical
    this.vertical.uniforms.tDiffuse.value = this.blurTarget.texture
    this.vertical.uniforms.v.value = amount / 256
    renderer.setRenderTarget(this.target)
    renderer.render(this.blurPlane, this.camera)
    this.blurPlane.visible = false
  }
}
