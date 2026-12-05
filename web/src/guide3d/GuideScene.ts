import {
  DirectionalLight,
  Group,
  HemisphereLight,
  NeutralToneMapping,
  Object3D,
  PerspectiveCamera,
  PMREMGenerator,
  type Texture,
  Scene,
  Vector3,
  WebGLRenderer,
} from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { type ArmAngles, blendAngles } from '../features/guide3d/armPose'
import { clampReading, demoKeyframes, FIGURE_MOTION } from '../features/guide3d/figureMotion'
import { fitPoints } from '../features/guide3d/fit'
import { SETUPS, viewDirection } from '../features/guide3d/setups'
import { framePoints } from './framing'
import { createPerson, type Person, type PersonTemplate } from './person'
import { poseView } from './posePerson'
import { disposeTree } from './props'
import { rangeArcs } from './rangeArcs'
import { armBones, boneName, fingerBones, handBones, Rig } from './rig'
import { buildStage, type Stage } from './stage'
import type { GuideMode, GuideView, LabelSpot } from './types'

export interface GuideOptions {
  reducedMotion: boolean
  /** Called after each picture with where the distance label goes (null = no label). */
  onLabel?: (spot: LabelSpot | null) => void
}

const FOV = 30
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)

/** Bones drawn in amber: the arm, the hand, forearm and hand, or the measured finger or thumb. */
function highlighted(view: GuideView): string[] {
  const { side } = view
  switch (FIGURE_MOTION[view.figure].highlight) {
    case 'hand':
      return handBones(side)
    case 'forearm':
      return [boneName(side, 'Forearm'), ...handBones(side)]
    case 'finger':
      return fingerBones(side, view.finger ?? 'index')
    case 'thumb':
      return fingerBones(side, 'thumb')
    default:
      return armBones(side)
  }
}

/** Timing of a demo: wait, then play through the key poses once and hold the last. */
function timing(mode: GuideMode, keys: number) {
  if (mode.kind === 'range' || mode.kind === 'rest') return { delay: 0, duration: 0 }
  if (mode.kind === 'whole') return { delay: 500, duration: 2600 }
  return { delay: 300, duration: keys > 2 ? 2600 : 2000 }
}

/**
 * One 3D guide picture: the person in the movement's setup, the phone, and the arm moving once.
 * Draws only while something changes (playing, dragging, resizing), never in an idle loop.
 */
export class GuideScene {
  private readonly renderer: WebGLRenderer
  private readonly camera = new PerspectiveCamera(FOV, 1, 0.05, 40)
  private readonly scene = new Scene()
  private readonly controls: OrbitControls
  private readonly person: Person
  private readonly rig: Rig
  private readonly arcs = new Group()
  /** Soft light from a plain room all around, so skin and cloth shade the way they do indoors. */
  private readonly room: Texture
  private stage: Stage | null = null
  private view: GuideView | null = null
  private keys: ArmAngles[] = []
  private started = 0
  private frame = 0
  private aspect = 1

  constructor(canvas: HTMLCanvasElement, template: PersonTemplate, private readonly options: GuideOptions) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.setClearColor(0x000000, 0)
    this.renderer.toneMapping = NeutralToneMapping
    this.person = createPerson(template)
    this.rig = new Rig(this.person.root)
    this.scene.add(this.person.root, this.arcs, this.camera)
    const pmrem = new PMREMGenerator(this.renderer)
    const roomScene = new RoomEnvironment()
    this.room = pmrem.fromScene(roomScene, 0.04).texture
    roomScene.dispose()
    pmrem.dispose()
    this.scene.environment = this.room
    this.scene.environmentIntensity = 0.75
    this.scene.add(new HemisphereLight('#ffffff', '#aab3b0', 0.7))
    // key light rides with the viewer, from above and to the left, so the figure reads from any angle
    const key = new DirectionalLight('#ffffff', 1.5)
    const keyTarget = new Object3D()
    key.position.set(-1.2, 2, 1.5)
    keyTarget.position.set(0, 0, -3)
    key.target = keyTarget
    this.camera.add(key, keyTarget)
    this.controls = new OrbitControls(this.camera, canvas)
    this.controls.enableZoom = false
    this.controls.enablePan = false
    this.controls.rotateSpeed = 0.7
    this.controls.minPolarAngle = (20 * Math.PI) / 180
    this.controls.maxPolarAngle = (100 * Math.PI) / 180
    this.controls.addEventListener('change', () => this.requestDraw())
    // let the page still scroll up and down on phones; sideways drags turn the figure
    canvas.style.touchAction = 'pan-y'
  }

  show(view: GuideView) {
    const before = this.view
    this.view = view
    const motion = FIGURE_MOTION[view.figure]
    const setup = SETUPS[view.figure]
    if (!before || before.figure !== view.figure || before.side !== view.side || before.finger !== view.finger) {
      this.person.highlight(highlighted(view))
    }
    const { mode } = view
    const at = (r: number) => motion.angles(r, view.side, view.finger, view.edge)
    if (mode.kind === 'range') this.keys = [at(clampReading(view.figure, mode.end))]
    else if (mode.kind === 'rest') this.keys = [at(0)]
    else this.keys = demoKeyframes(view.figure, mode.kind === 'whole' ? 'whole' : mode.pose, view.side, view.finger, view.edge)
    // furniture and the phone are placed from the start position
    poseView(this.rig, view, at(0))
    this.removeStage()
    this.stage = buildStage(this.rig, setup, view.side)
    this.stage.device.visible = view.framing === 'setup'
    this.scene.add(this.stage.group, this.stage.device)
    this.buildArcs()
    this.frameView()
    this.replay()
  }

  replay() {
    this.started = performance.now()
    this.requestDraw()
  }

  resize(width: number, height: number) {
    if (width < 2 || height < 2) return
    this.renderer.setSize(width, height, false)
    this.aspect = width / height
    this.camera.aspect = this.aspect
    this.camera.updateProjectionMatrix()
    if (this.view) this.frameView()
    this.requestDraw()
  }

  dispose() {
    cancelAnimationFrame(this.frame)
    this.controls.dispose()
    this.removeStage()
    disposeTree(this.arcs)
    this.person.dispose()
    this.room.dispose()
    this.renderer.dispose()
    this.renderer.forceContextLoss()
  }

  private removeStage() {
    if (!this.stage) return
    this.scene.remove(this.stage.group, this.stage.device)
    disposeTree(this.stage.group)
    disposeTree(this.stage.device)
    this.stage = null
  }

  private requestDraw() {
    if (!this.frame) this.frame = requestAnimationFrame((now) => this.draw(now))
  }

  private draw(now: number) {
    this.frame = 0
    const view = this.view
    if (!view) return
    const { delay, duration } = timing(view.mode, this.keys.length)
    const t = this.options.reducedMotion || duration === 0 ? 1 : Math.max(0, Math.min(1, (now - this.started - delay) / duration))
    poseView(this.rig, view, this.anglesAt(ease(t)))
    this.renderer.render(this.scene, this.camera)
    this.placeLabel()
    if (t < 1) this.requestDraw()
  }

  /** Angles part way through the key poses (each step takes an equal share). */
  private anglesAt(t: number): ArmAngles {
    const steps = this.keys.length - 1
    if (steps <= 0) return this.keys[0]
    const at = Math.min(steps - 1e-9, t * steps)
    const i = Math.floor(at)
    return blendAngles(this.keys[i], this.keys[i + 1], at - i)
  }

  private buildArcs() {
    disposeTree(this.arcs)
    this.arcs.clear()
    for (const arc of rangeArcs(this.rig, this.view!)) this.arcs.add(arc)
  }

  /** Picks the default viewing angle and distance so the movement (and, for the setup view, the phone) fits. */
  private frameView() {
    const view = this.view!
    const direction = viewDirection(SETUPS[view.figure], view.side, view.framing)
    const points = framePoints(this.rig, view, this.keys, this.stage)
    const fit = fitPoints(points, direction, FOV, this.aspect, view.framing === 'setup' ? 0.06 : 0.12)
    const target = new Vector3(...fit.target)
    this.controls.target.copy(target)
    this.camera.position.copy(target).addScaledVector(new Vector3(...direction), fit.distance)
    this.camera.near = Math.max(0.05, fit.distance / 50)
    this.camera.far = fit.distance * 4
    this.camera.updateProjectionMatrix()
    this.controls.update()
  }

  private placeLabel() {
    const { onLabel } = this.options
    if (!onLabel) return
    if (!this.stage || this.view?.framing !== 'setup') return onLabel(null)
    const p = this.stage.label.clone().project(this.camera)
    if (p.z > 1 || Math.abs(p.x) > 1 || Math.abs(p.y) > 1) return onLabel(null)
    const canvas = this.renderer.domElement
    onLabel({ x: ((p.x + 1) / 2) * canvas.clientWidth, y: ((1 - p.y) / 2) * canvas.clientHeight, text: SETUPS[this.view.figure].distanceLabel })
  }
}
