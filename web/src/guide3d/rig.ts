import { type Bone, Matrix4, type Object3D, Quaternion, Vector3 } from 'three'
import type { Side } from '../features/body/side'
import type { ArmPose, Segment } from '../features/guide3d/armPose'
import type { FingerName } from '../features/movements/types'
import { type Vec3, axisToward, rotate } from '../features/guide3d/vec'

/** Bone names in the Rocketbox (3ds Max Biped) skeleton. */
export const boneName = (side: Side, part: string) => `Bip01_${side === 'left' ? 'L' : 'R'}_${part}`
const ARM_PARTS = ['UpperArm', 'Forearm', 'Hand'] as const
const FINGERS = ['Finger0', 'Finger01', 'Finger02', 'Finger1', 'Finger11', 'Finger12', 'Finger2', 'Finger21', 'Finger22', 'Finger3', 'Finger31', 'Finger32', 'Finger4', 'Finger41', 'Finger42']
export const handBones = (side: Side) => [boneName(side, 'Hand'), ...FINGERS.map((f) => boneName(side, f))]
export const armBones = (side: Side) => [boneName(side, 'UpperArm'), boneName(side, 'Forearm'), ...handBones(side)]
/** Bones of each finger, knuckle to tip (Biped: Finger1 = index … Finger4 = little, Finger0 = thumb). */
const FINGER_BONES: Record<FingerName, string[]> = {
  index: ['Finger1', 'Finger11', 'Finger12'],
  middle: ['Finger2', 'Finger21', 'Finger22'],
  ring: ['Finger3', 'Finger31', 'Finger32'],
  little: ['Finger4', 'Finger41', 'Finger42'],
}
const THUMB_BONES = ['Finger0', 'Finger01', 'Finger02']
export const fingerBones = (side: Side, finger: FingerName | 'thumb') =>
  (finger === 'thumb' ? THUMB_BONES : FINGER_BONES[finger]).map((b) => boneName(side, b))
/** Index to little finger: how far each spreads from the middle finger when held together (toward the thumb +). */
const TOGETHER = [
  ['Finger1', 3],
  ['Finger2', 0],
  ['Finger3', -3],
  ['Finger4', -6],
] as const

const v3 = (v: Vec3) => new Vector3(v[0], v[1], v[2])
/** Rotation whose columns are a part's direction, front and side. */
const basis = (dir: Vector3, front: Vector3) => {
  const d = dir.clone().normalize()
  const f = front.clone().sub(d.clone().multiplyScalar(front.dot(d))).normalize()
  return new Matrix4().makeBasis(d, f, d.clone().cross(f))
}

/**
 * Poses the skeleton by direction: each part is turned from its rest pose so it points the given way
 * with its front facing the given way, whatever the bone's own axes are. All in the model's frame
 * (x = the person's left, y = up, z = forward).
 */
export class Rig {
  private readonly bones = new Map<string, Bone>()
  private readonly restLocal = new Map<Bone, Quaternion>()
  private readonly restModel = new Map<Bone, Quaternion>()
  private readonly restFrames = new Map<string, Matrix4>()
  /** Bip01: the node that carries the whole skeleton's height (not itself skinned). */
  private readonly body: Object3D
  private readonly restBodyPosition: Vector3

  constructor(private readonly root: Object3D) {
    root.updateMatrixWorld(true)
    root.traverse((o) => {
      if ((o as Bone).isBone) {
        const bone = o as Bone
        this.bones.set(bone.name, bone)
        this.restLocal.set(bone, bone.quaternion.clone())
        this.restModel.set(bone, this.modelQuaternion(bone))
      }
    })
    const body = root.getObjectByName('Bip01')
    if (!body) throw new Error('The guide model has no Bip01 node')
    this.body = body
    this.restBodyPosition = body.position.clone()
    for (const side of ['left', 'right'] as Side[]) this.storeArmFrames(side)
    for (const side of ['left', 'right'] as Side[]) this.storeLegFrames(side)
  }

  bone(name: string): Bone {
    const b = this.bones.get(name)
    if (!b) throw new Error(`No bone ${name}`)
    return b
  }

  /** Joint position in the model's frame. */
  position(name: string): Vector3 {
    this.root.updateMatrixWorld(true)
    return this.root.worldToLocal(this.bone(name).getWorldPosition(new Vector3()))
  }

  reset() {
    for (const [bone, q] of this.restLocal) bone.quaternion.copy(q)
    this.body.position.copy(this.restBodyPosition)
    this.root.updateMatrixWorld(true)
  }

  setArm(side: Side, pose: ArmPose, fingerCurl: number) {
    const parts: Record<(typeof ARM_PARTS)[number], Segment> = { UpperArm: pose.upperArm, Forearm: pose.forearm, Hand: pose.hand }
    for (const part of ARM_PARTS) this.aim(boneName(side, part), v3(parts[part].dir), v3(parts[part].front))
    if (pose.fingers && pose.thumbBones) return this.setHand(side, pose.fingers, pose.thumbBones)
    // fingers side by side, bent at the knuckles (their middle and end joints keep the model's own bend)
    const { dir, front } = pose.hand
    for (const [finger, spread] of TOGETHER) {
      const fanned = rotate(dir, axisToward(dir, pose.thumb), spread)
      const curl = axisToward(fanned, front)
      this.aim(boneName(side, finger), v3(rotate(fanned, curl, fingerCurl)), v3(rotate(front, curl, fingerCurl)))
    }
  }

  /** Every finger and thumb bone aimed, so each joint shows its exact bend. */
  private setHand(side: Side, fingers: Record<FingerName, Segment[]>, thumb: Segment[]) {
    const aimAll = (bones: string[], segments: Segment[]) => bones.forEach((b, k) => this.aim(b, v3(segments[k].dir), v3(segments[k].front)))
    for (const finger of Object.keys(FINGER_BONES) as FingerName[]) aimAll(fingerBones(side, finger), fingers[finger])
    aimAll(fingerBones(side, 'thumb'), thumb)
  }

  /** Lifts the shoulder girdle (as it does when the arm goes above shoulder height). */
  shrug(side: Side, deg: number) {
    const out = new Vector3(side === 'left' ? 1 : -1, 0, 0)
    this.turn(boneName(side, 'Clavicle'), out.clone().cross(new Vector3(0, 1, 0)).normalize(), deg)
  }

  /** Seated: thighs forward, shins down, feet flat on the floor. */
  sit() {
    for (const side of ['left', 'right'] as Side[]) {
      const out = side === 'left' ? 0.06 : -0.06
      this.aim(boneName(side, 'Thigh'), new Vector3(out, -0.06, 1), new Vector3(0, 1, 0))
      this.aim(boneName(side, 'Calf'), new Vector3(0, -1, -0.03), new Vector3(0, 0, 1))
      this.keepRest(boneName(side, 'Foot'))
    }
  }

  /** Upper body leans forward from the waist; the head stays level. */
  lean(deg: number) {
    const axis = new Vector3(1, 0, 0)
    this.turn('Bip01_Spine1', axis, deg * 0.5)
    this.turn('Bip01_Spine2', axis, deg * 0.5)
    this.keepRest('Bip01_Head')
  }

  /** Moves the body up or down so the lowest foot joint is where it is when standing. */
  groundFeet() {
    const rest = 0.102 // ankle height of the model standing
    const lowest = Math.min(this.position(boneName('left', 'Foot')).y, this.position(boneName('right', 'Foot')).y)
    this.body.position.y += rest - lowest
    this.root.updateMatrixWorld(true)
  }

  private modelQuaternion(o: Object3D): Quaternion {
    const rootInverse = this.root.getWorldQuaternion(new Quaternion()).invert()
    return rootInverse.multiply(o.getWorldQuaternion(new Quaternion()))
  }

  private storeArmFrames(side: Side) {
    const p = (part: string) => this.position(boneName(side, part))
    const shoulder = p('UpperArm')
    const elbow = p('Forearm')
    const wrist = p('Hand')
    const upperDir = elbow.clone().sub(shoulder)
    const foreDir = wrist.clone().sub(elbow)
    const handDir = p('Finger2').sub(wrist)
    // palm normal from the knuckles: little finger to index across the palm
    const across = p('Finger1').sub(p('Finger4')).normalize()
    const palm = side === 'right' ? across.clone().cross(handDir.clone().normalize()) : handDir.clone().normalize().cross(across)
    this.restFrames.set(boneName(side, 'UpperArm'), basis(upperDir, foreDir)) // the rest pose's slight bend shows the crease
    this.restFrames.set(boneName(side, 'Forearm'), basis(foreDir, palm))
    this.restFrames.set(boneName(side, 'Hand'), basis(handDir, palm))
    // each finger and thumb bone along its own length (the bone's x axis), front toward the palm
    for (const finger of [...Object.keys(FINGER_BONES), 'thumb'] as (FingerName | 'thumb')[]) {
      for (const name of fingerBones(side, finger)) this.restFrames.set(name, basis(this.along(name), palm))
    }
  }

  /** The way a bone points (its x axis), in the model's frame. */
  private along(name: string): Vector3 {
    return new Vector3(1, 0, 0).applyQuaternion(this.modelQuaternion(this.bone(name)))
  }

  private storeLegFrames(side: Side) {
    const p = (part: string) => this.position(boneName(side, part))
    const forward = new Vector3(0, 0, 1)
    this.restFrames.set(boneName(side, 'Thigh'), basis(p('Calf').sub(p('Thigh')), forward))
    this.restFrames.set(boneName(side, 'Calf'), basis(p('Foot').sub(p('Calf')), forward))
  }

  /** Turns a bone so its part points along dir with its front toward front. */
  private aim(name: string, dir: Vector3, front: Vector3) {
    const bone = this.bone(name)
    const rest = this.restFrames.get(name)
    if (!rest) throw new Error(`No rest frame for ${name}`)
    const delta = new Quaternion().setFromRotationMatrix(basis(dir, front).multiply(rest.clone().transpose()))
    this.setModelQuaternion(bone, delta.multiply(this.restModel.get(bone)!))
  }

  /** Turns a bone from its rest pose about an axis in the model's frame. */
  private turn(name: string, axis: Vector3, deg: number) {
    const bone = this.bone(name)
    const current = this.modelQuaternion(bone)
    this.setModelQuaternion(bone, new Quaternion().setFromAxisAngle(axis, (deg * Math.PI) / 180).multiply(current))
  }

  /** Keeps a bone facing the way it does at rest, whatever its parents do. */
  private keepRest(name: string) {
    const bone = this.bone(name)
    this.setModelQuaternion(bone, this.restModel.get(bone)!.clone())
  }

  private setModelQuaternion(bone: Bone, want: Quaternion) {
    const parent = bone.parent ? this.modelQuaternion(bone.parent) : new Quaternion()
    bone.quaternion.copy(parent.invert().multiply(want))
    bone.updateMatrixWorld(true)
  }
}
