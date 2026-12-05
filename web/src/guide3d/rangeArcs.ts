import { type Mesh, Vector3 } from 'three'
import { armPose } from '../features/guide3d/armPose'
import { clampReading, FIGURE_MOTION, type FigureMotion, type MotionArc } from '../features/guide3d/figureMotion'
import { SETUPS, cameraDirection } from '../features/guide3d/setups'
import { rangeArc, readingsBetween } from './arcs'
import { COLORS } from './palette'
import { poseView } from './posePerson'
import { boneName, type Rig } from './rig'
import type { GuideView } from './types'

const PART_ARC = {
  upperArm: { pivot: 'UpperArm', radius: 0.2, thin: 0.008, toward: 0.06 },
  forearm: { pivot: 'Forearm', radius: 0.13, thin: 0.008, toward: 0.06 },
  hand: { pivot: 'Hand', radius: 0.085, thin: 0.004, toward: 0.03 },
}

/** The moving part's arc around its near joint, unless the movement names another. */
function arcOf(motion: FigureMotion, view: GuideView): MotionArc {
  if (motion.arc) return motion.arc(view.finger ?? 'index')
  const part = motion.moving
  return { ...PART_ARC[part], along: (p) => p[part].dir }
}

/**
 * Arcs around the moving joint, like the flat figure's: the typical range faint, the measured range
 * in amber. They sit a little toward the phone, so the arm doesn't hide them.
 */
export function rangeArcs(rig: Rig, view: GuideView): Mesh[] {
  const motion = FIGURE_MOTION[view.figure]
  const setup = SETUPS[view.figure]
  poseView(rig, view, motion.angles(0, view.side, view.finger, view.edge))
  const arc = arcOf(motion, view)
  const toward = new Vector3(...cameraDirection(setup, view.side))
  const centre = rig.position(boneName(view.side, arc.pivot)).addScaledVector(toward, arc.toward)
  const directions = (a: number, b: number) =>
    readingsBetween(a, b).map((r) => arc.along(armPose(motion.angles(r, view.side, view.finger, view.edge), view.side)))
  const { radius, thin } = arc
  const arcs: (Mesh | null)[] = []
  if (view.normalEnd !== null) arcs.push(rangeArc(centre, directions(0, view.normalEnd), radius, thin, COLORS.normalArc, 0.55))
  if (view.mode.kind === 'range') {
    const [start, end] = [view.mode.start, view.mode.end].map((r) => clampReading(view.figure, r))
    arcs.push(rangeArc(centre, directions(start, end), radius, thin * 1.9, COLORS.arm))
  }
  return arcs.filter((a): a is Mesh => a !== null)
}
