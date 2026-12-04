import { type Mesh, Vector3 } from 'three'
import { armPose } from '../features/guide3d/armPose'
import { clampReading, FIGURE_MOTION } from '../features/guide3d/figureMotion'
import { SETUPS, cameraDirection } from '../features/guide3d/setups'
import { rangeArc, readingsBetween } from './arcs'
import { COLORS } from './palette'
import { posePerson } from './posePerson'
import { boneName, type Rig } from './rig'
import type { GuideView } from './types'

const RADIUS = { upperArm: 0.2, forearm: 0.13, hand: 0.085 }
const PIVOT = { upperArm: 'UpperArm', forearm: 'Forearm', hand: 'Hand' }

/**
 * Arcs around the moving joint, like the flat figure's: the typical range faint, the measured range
 * in amber. They sit a little toward the phone, so the arm doesn't hide them.
 */
export function rangeArcs(rig: Rig, view: GuideView): Mesh[] {
  const motion = FIGURE_MOTION[view.figure]
  const setup = SETUPS[view.figure]
  posePerson(rig, setup.posture, view.side, motion.angles(0, view.side))
  const toward = new Vector3(...cameraDirection(setup, view.side))
  const centre = rig.position(boneName(view.side, PIVOT[motion.moving])).addScaledVector(toward, motion.moving === 'hand' ? 0.03 : 0.06)
  const directions = (a: number, b: number) =>
    readingsBetween(a, b).map((r) => armPose(motion.angles(r, view.side), view.side)[motion.moving].dir)
  const radius = RADIUS[motion.moving]
  const thin = motion.moving === 'hand' ? 0.004 : 0.008
  const arcs: (Mesh | null)[] = []
  if (view.normalEnd !== null) arcs.push(rangeArc(centre, directions(0, view.normalEnd), radius, thin, COLORS.normalArc, 0.55))
  if (view.mode.kind === 'range') {
    const [start, end] = [view.mode.start, view.mode.end].map((r) => clampReading(view.figure, r))
    arcs.push(rangeArc(centre, directions(start, end), radius, thin * 1.9, COLORS.arm))
  }
  return arcs.filter((a): a is Mesh => a !== null)
}
