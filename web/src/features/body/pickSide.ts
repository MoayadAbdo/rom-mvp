import type { Point3D } from '../../geometry/types'
import type { Side } from './side'
import { nearSide } from './nearSide'

export type SideChoice = Side | 'auto'

/**
 * Auto picks the arm nearest the camera, from where the person faces (see nearSide).
 * Model scores aren't used: RTMPose scores hidden arms as high as visible ones.
 * When the facing can't be told, it keeps the current arm.
 */
export function pickSide(image: Point3D[], choice: SideChoice, current: Side, aspect: number): Side {
  if (choice !== 'auto') return choice
  return nearSide(image, aspect) ?? current
}
