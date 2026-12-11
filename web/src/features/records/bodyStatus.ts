import type { Side } from '../body/side'
import type { MovementId } from '../movements/types'
import { BODY_JOINTS, type BodyPoint, type JointStatus } from './bodyJoints'
import { latestPerMovement } from './history'
import { bodyJointOfMovement } from './patientSheet'
import type { Measurement, RomType } from './types'

export type BodyStatus = Partial<Record<BodyPoint, JointStatus>>

/** Where a movement sits on the body, on one side. */
export function pointOf(movement: MovementId, side: Side): BodyPoint {
  return `${side}.${bodyJointOfMovement(movement)}`
}

/**
 * Each body point's state at its latest readings: limited if any movement there is limited, else
 * normal if one is within normal. Points never measured are left out, or (with `sides`) marked
 * "not measured" on those sides, so the report says so in words.
 */
export function bodyStatus(measurements: Measurement[], options: { romType?: RomType; sides?: Side[] } = {}): BodyStatus {
  const status: BodyStatus = {}
  for (const side of options.sides ?? []) {
    for (const joint of BODY_JOINTS) status[`${side}.${joint}`] = 'not-measured'
  }
  for (const row of latestPerMovement(measurements, options.romType)) {
    for (const side of ['left', 'right'] as Side[]) {
      const latest = row[side]?.latest
      if (!latest || latest.limited === null) continue
      const point = pointOf(row.movement, side)
      if (latest.limited) status[point] = 'limited'
      else if (status[point] !== 'limited') status[point] = 'normal'
    }
  }
  return status
}

/** Only the limited points: the small mark beside a patient's name. */
export function limitedPoints(measurements: Measurement[]): BodyStatus {
  const all = bodyStatus(measurements)
  return Object.fromEntries(Object.entries(all).filter(([, s]) => s === 'limited')) as BodyStatus
}

/** How many movements are picked at each point, for the new visit's body. */
export function pickedAt(movements: MovementId[], sides: Side[]): Partial<Record<BodyPoint, number>> {
  const count: Partial<Record<BodyPoint, number>> = {}
  for (const side of sides) {
    for (const m of movements) {
      const point = pointOf(m, side)
      count[point] = (count[point] ?? 0) + 1
    }
  }
  return count
}
