import { MOVEMENTS } from '../../features/movements/catalog'
import type { MovementId } from '../../features/movements/types'
import type { BodyJoint } from '../../features/records/bodyJoints'
import { formatShortDate } from '../../text'
import { patientText as T } from './patientText'

/** The movement's name under its joint's heading: "Wrist flexion" reads "Flexion" under Wrist. */
export function shortName(movement: MovementId, joint: BodyJoint): string {
  const name = MOVEMENTS[movement].name
  const prefix = `${T.joint[joint]} `
  if (!name.startsWith(prefix)) return name
  const rest = name.slice(prefix.length)
  return rest[0].toUpperCase() + rest.slice(1)
}

const FINGER = /^(thumb|index|middle|ring|little)-(mp|pip|dip|ip)$/

/** A name short enough for a label on the body: "Little PIP" for a finger joint, else as under its joint. */
export function noteName(movement: MovementId, joint: BodyJoint): string {
  const finger = FINGER.exec(movement)
  if (!finger) return shortName(movement, joint)
  return `${finger[1][0].toUpperCase()}${finger[1].slice(1)} ${finger[2].toUpperCase()}`
}

/** A name for a small switch between a joint's movements: "Ulnar" for ulnar deviation. */
export const tabName = (movement: MovementId, joint: BodyJoint) => noteName(movement, joint).replace(/ deviation$/, '')

export const fullName = (movement: MovementId) => MOVEMENTS[movement].name

/** "23 Oct" for a visit day (yyyy-mm-dd). */
export const dayLabel = (day: string) => formatShortDate(`${day}T12:00:00`)
