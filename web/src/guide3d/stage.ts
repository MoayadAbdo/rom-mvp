import { Group, type Mesh, Vector3 } from 'three'
import type { Side } from '../features/body/side'
import { type GuideSetup, cameraDirection } from '../features/guide3d/setups'
import { boneName, type Rig } from './rig'
import { boomStand, chair, phone, sightLine, stand, table } from './props'

export interface Stage {
  /** Chair and table. */
  group: Group
  /** The phone, its stand and the sight line (shown in the setup view). */
  device: Group
  /** Where the phone is and what it points at. */
  phone: Vector3
  aim: Vector3
  /** Where the distance label sits, on the sight line. */
  label: Vector3
  /** Furniture corners, so the setup view keeps them in the picture. */
  extent: Vector3[]
}

/**
 * Furniture, the phone and its sight line for a setup, placed from the person posed at the start:
 * table tops meet the resting forearm, the phone stands at the setup's distance.
 */
export function buildStage(rig: Rig, setup: GuideSetup, side: Side): Stage {
  const group = new Group()
  const extent: Vector3[] = []
  const p = (part: string) => rig.position(boneName(side, part))
  const out = new Vector3(side === 'left' ? 1 : -1, 0, 0)
  const elbow = p('Forearm')
  const wrist = p('Hand')

  const aim =
    setup.aim === 'chest'
      ? rig.position('Bip01_Spine2').setY(1.2)
      : wrist.clone().lerp(p('Finger2'), setup.posture === 'sit-upright' ? 0.3 : 0.6)
  const at = aim.clone().addScaledVector(new Vector3(...cameraDirection(setup, side)), setup.distance)
  const size = setup.aim === 'chest' ? 2.2 : 1.2
  const handset = phone(size)
  handset.position.copy(at)
  if (setup.camera === 'above') handset.up.set(0, 0, 1)
  handset.lookAt(aim)
  const device = new Group()
  device.add(handset, sightLine(at, aim))
  const underPhone = at.clone().setY(at.y - 0.075 * size)

  if (setup.posture === 'stand') {
    device.add(stand(underPhone))
  } else {
    const hip = rig.position(boneName(side, 'Thigh'))
    const seatY = hip.y - 0.085
    group.add(chair(seatY, 0, hip.z + 0.17))
    extent.push(new Vector3(0.25, 0, hip.z - 0.25), new Vector3(-0.25, seatY + 0.45, hip.z - 0.2))
  }
  if (setup.posture === 'sit') device.add(stand(underPhone))
  if (setup.posture === 'sit-upright') {
    // both elbows rest on a table in front; the phone is propped on the far side of it
    const topY = elbow.y - 0.045
    const box = { minX: -0.6, maxX: 0.6, minZ: elbow.z - 0.14, maxZ: at.z + 0.12 }
    group.add(table(topY, box))
    device.add(stand(underPhone, topY))
    extent.push(new Vector3(box.minX, topY, box.minZ), new Vector3(box.maxX, 0, box.maxZ))
  }
  if (setup.posture === 'sit-table') {
    // a table beside the chair; the forearm lies on it, the hand over its front edge (bending)
    // or flat on it (tilting, filmed from above)
    const topY = Math.min(elbow.y, wrist.y) - 0.04
    const inner = elbow.x - out.x * 0.11
    const outer = inner + out.x * 0.46
    const front = setup.camera === 'above' ? wrist.z + 0.32 : wrist.z - 0.03
    const box = { minX: Math.min(inner, outer), maxX: Math.max(inner, outer), minZ: elbow.z - 0.3, maxZ: front }
    group.add(table(topY, box))
    device.add(setup.camera === 'above' ? boomStand(at, new Vector3(0, 0, 1)) : stand(underPhone))
    extent.push(new Vector3(box.minX, topY, box.minZ), new Vector3(box.maxX, 0, box.maxZ))
  }
  extent.push(at.clone().setY(0))
  for (const part of [group, device]) part.traverse((o) => (o.castShadow = o.receiveShadow = (o as Mesh).isMesh === true))

  // the label sits nearer the phone, so it doesn't cover the hand
  return { group, device, phone: at, aim, label: at.clone().lerp(aim, 0.38), extent }
}
