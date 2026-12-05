import { Vector3 } from 'three'
import type { ArmAngles } from '../features/guide3d/armPose'
import { FIGURE_MOTION } from '../features/guide3d/figureMotion'
import { SETUPS } from '../features/guide3d/setups'
import type { Vec3 } from '../features/guide3d/vec'
import { poseView } from './posePerson'
import { boneName, type Rig } from './rig'
import type { Stage } from './stage'
import type { GuideView } from './types'

const toVec3 = (v: Vector3): Vec3 => [v.x, v.y, v.z]

/**
 * Points the picture must hold, over every key pose. The setup view shows the whole person and the
 * phone; the movement view crops the legs (seated: from the table up).
 */
export function framePoints(rig: Rig, view: GuideView, keys: ArmAngles[], stage: Stage | null): Vec3[] {
  const setup = SETUPS[view.figure]
  if (FIGURE_MOTION[view.figure].closeUp && view.framing === 'move') return handPoints(rig, view, keys)
  const whole = view.framing === 'setup' && setup.posture === 'stand'
  const body = whole ? ['Head', 'L_Toe0', 'R_Toe0', 'L_Finger22', 'R_Finger22'] : ['Head', 'L_UpperArm', 'R_UpperArm']
  const names = [...body.map((p) => `Bip01_${p}`), ...['Forearm', 'Hand', 'Finger22'].map((p) => boneName(view.side, p))]
  const points: Vec3[] = []
  for (const key of keys.length > 1 ? keys : [keys[0], FIGURE_MOTION[view.figure].angles(0, view.side, view.finger, view.edge)]) {
    poseView(rig, view, key)
    for (const name of names) points.push(toVec3(rig.position(name)))
    points.push(toVec3(rig.position('Bip01_Head').add(new Vector3(0, 0.24, 0))))
    const below =
      setup.posture === 'stand'
        ? rig.position('Bip01_Pelvis').add(new Vector3(0, -0.2, 0))
        : rig.position(boneName(view.side, 'Forearm')).add(new Vector3(0, -0.1, 0))
    points.push(toVec3(below))
  }
  if (stage && view.framing === 'setup') points.push(toVec3(stage.phone), ...stage.extent.map(toVec3))
  return points
}

/** The hand and every fingertip over the key poses: the movement view of a finger or the thumb. */
function handPoints(rig: Rig, view: GuideView, keys: ArmAngles[]): Vec3[] {
  const points: Vec3[] = []
  const tip = (base: string, end: string) => {
    const a = rig.position(boneName(view.side, base))
    const b = rig.position(boneName(view.side, end))
    return b.clone().addScaledVector(b.clone().sub(a), 0.9)
  }
  for (const key of keys.length > 1 ? keys : [keys[0], FIGURE_MOTION[view.figure].angles(0, view.side, view.finger, view.edge)]) {
    poseView(rig, view, key)
    points.push(toVec3(rig.position(boneName(view.side, 'Hand'))))
    for (const [base, end] of [['Finger01', 'Finger02'], ['Finger11', 'Finger12'], ['Finger21', 'Finger22'], ['Finger31', 'Finger32'], ['Finger41', 'Finger42']]) {
      points.push(toVec3(tip(base, end)))
    }
  }
  return points
}
