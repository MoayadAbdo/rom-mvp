import { MIN_VISIBILITY } from '../../config'
import type { Point3D } from '../../geometry/types'
import { armVisibility, type Side } from './elbowAngle'

export type SideChoice = Side | 'auto'

/** In side view only the near arm is seen. Auto keeps the current arm until it is lost. */
export function pickSide(image: Point3D[], choice: SideChoice, current: Side): Side {
  if (choice !== 'auto') return choice
  const other: Side = current === 'left' ? 'right' : 'left'
  const keep = armVisibility(image, current) >= MIN_VISIBILITY
  return keep || armVisibility(image, other) < MIN_VISIBILITY ? current : other
}
