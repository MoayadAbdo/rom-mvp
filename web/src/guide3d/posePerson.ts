import { otherSide, type Side } from '../features/body/side'
import { type ArmAngles, armPose } from '../features/guide3d/armPose'
import { LEAN, restingArm, shrugFor } from '../features/guide3d/posture'
import type { Posture } from '../features/guide3d/setups'
import type { Rig } from './rig'

/** Puts the whole person in the setup's posture with the measured arm at the given angles. */
export function posePerson(rig: Rig, posture: Posture, side: Side, arm: ArmAngles) {
  rig.reset()
  if (posture !== 'stand') rig.sit()
  if (LEAN[posture]) rig.lean(LEAN[posture])
  const other = otherSide(side)
  const resting = restingArm(posture, other)
  rig.setArm(other, armPose(resting, other), resting.fingerCurl)
  const pose = armPose(arm, side)
  rig.shrug(side, shrugFor(pose))
  rig.setArm(side, pose, arm.fingerCurl)
  if (posture !== 'stand') rig.groundFeet()
}
