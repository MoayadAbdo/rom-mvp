import { type Camera, DirectionalLight, Object3D, PMREMGenerator, type Scene, type Texture, Vector3, type WebGLRenderer } from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'

/** Where each light comes from, seen from the viewer (x = right, y = up, z = toward the viewer). */
const KEY = new Vector3(-0.62, 0.62, 0.48).normalize()
const FILL = new Vector3(0.85, 0.05, 0.52).normalize()
const RIM = new Vector3(0.45, 0.55, -0.7).normalize()

/**
 * Soft photo-studio light that rides with the viewer, so the person reads the same from any angle:
 * a warm key from above left that casts soft shadows (an arm on the body, fingers on the palm),
 * a cool fill from the right, a rim from behind that lifts the outline off the page, and a plain
 * room all around for soft light and reflections.
 */
export class StudioLights {
  private readonly key = new DirectionalLight('#fff3e6', 3)
  private readonly fill = new DirectionalLight('#e6eeff', 0.4)
  private readonly rim = new DirectionalLight('#ffffff', 1.1)
  /** The point looked at, in the viewer's frame. */
  private readonly aim = new Object3D()
  private readonly room: Texture

  constructor(renderer: WebGLRenderer, scene: Scene, camera: Camera) {
    const pmrem = new PMREMGenerator(renderer)
    const roomScene = new RoomEnvironment()
    this.room = pmrem.fromScene(roomScene, 0.04).texture
    roomScene.dispose()
    pmrem.dispose()
    scene.environment = this.room
    scene.environmentIntensity = 0.3
    const { shadow } = this.key
    this.key.castShadow = true
    shadow.mapSize.set(1024, 1024)
    shadow.radius = 4
    shadow.bias = -0.0004
    for (const light of [this.key, this.fill, this.rim]) light.target = this.aim
    camera.add(this.key, this.fill, this.rim, this.aim)
  }

  /** Places the lights for a view of a point `distance` ahead, keeping shadows sharp for its size. */
  frame(distance: number, radius: number) {
    this.aim.position.set(0, 0, -distance)
    const away = radius * 3 + 0.5
    for (const [light, from] of [[this.key, KEY], [this.fill, FILL], [this.rim, RIM]] as const) {
      light.position.copy(this.aim.position).addScaledVector(from, away)
    }
    const cam = this.key.shadow.camera
    cam.left = cam.bottom = -radius
    cam.right = cam.top = radius
    cam.near = 0.05
    cam.far = away + radius * 2
    cam.updateProjectionMatrix()
    // about two shadow texels, so skin doesn't shadow itself in stripes
    this.key.shadow.normalBias = (radius * 4) / this.key.shadow.mapSize.x
  }

  dispose() {
    this.key.shadow.dispose()
    this.room.dispose()
  }
}
