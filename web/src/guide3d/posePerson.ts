import { otherSide, type Side } from '../features/body/side'
import { type ArmAngles, armPose } from '../features/guide3d/armPose'
import { FIGURE_MOTION } from '../features/guide3d/figureMotion'
import { LEAN, restingArm, shrugFor } from '../features/guide3d/posture'
import { type Posture, SETUPS } from '../features/guide3d/setups'
import type { Rig } from './rig'
import type { GuideView } from './types'

/** Puts the whole person in the setup's posture with the measured arm at the given angles. */
export function posePerson(rig: Rig, posture: Posture, side: Side, arm: ArmAngles, resting?: ArmAngles) {
  rig.reset()
  if (posture !== 'stand') rig.sit()
  if (LEAN[posture]) rig.lean(LEAN[posture])
  const other = otherSide(side)
  const still = resting ?? restingArm(posture, other)
  rig.setArm(other, armPose(still, other), still.fingerCurl)
  const pose = armPose(arm, side)
  rig.shrug(side, shrugFor(pose))
  rig.setArm(side, pose, arm.fingerCurl)
  if (posture !== 'stand') rig.groundFeet()
}

/** The person for a view: its setup's posture, the measured arm at these angles, the other arm where the movement wants it. */
export function poseView(rig: Rig, view: GuideView, arm: ArmAngles) {
  const motion = FIGURE_MOTION[view.figure]
  posePerson(rig, SETUPS[view.figure].posture, view.side, arm, motion.otherArm?.(otherSide(view.side), view.finger ?? 'index', view.edge))
}
