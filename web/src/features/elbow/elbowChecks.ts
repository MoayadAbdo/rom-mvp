import { checkFraming, FRAMING_MESSAGES } from '../../framing/checkFraming'
import type { Point3D } from '../../geometry/types'
import { MAX_TILT_DEG, MIN_BRIGHTNESS } from '../setup/setupChecks'
import type { Side } from './elbowAngle'
import { elbowFramingRule, MAX_SHOULDER_RATIO, shoulderRatio, TURN_SIDEWAYS } from './elbowFraming'
import { nearSide } from './nearSide'

export interface Check {
  id: 'person' | 'arm' | 'distance' | 'side' | 'near' | 'light' | 'tilt'
  label: string
  ok: boolean
  /** What to do when not ok. */
  fix: string
}

export interface Camera {
  tilt?: number | null
  brightness?: number | null
}

/** Everything that must be right before a reading can be trusted, in the order to fix it. */
export function elbowChecks(image: Point3D[] | null, side: Side, aspect: number, camera: Camera = {}): Check[] {
  const framing = checkFraming(image, elbowFramingRule(side), aspect)
  const has = (message: string) => framing.includes(message)
  const seen = image !== null
  const armSeen = seen && !has(FRAMING_MESSAGES.hidden) && !has(FRAMING_MESSAGES.edge)
  const near = image ? nearSide(image) : null

  const checks: Check[] = [
    { id: 'person', label: 'Person in view', ok: seen, fix: 'Step into view of the camera' },
    { id: 'arm', label: 'Whole arm and hip in view', ok: armSeen, fix: framing[0] ?? FRAMING_MESSAGES.hidden },
    {
      id: 'distance',
      label: 'Right distance',
      ok: armSeen && !has(FRAMING_MESSAGES.closer) && !has(FRAMING_MESSAGES.back),
      fix: has(FRAMING_MESSAGES.back) ? FRAMING_MESSAGES.back : FRAMING_MESSAGES.closer,
    },
    {
      id: 'side',
      label: 'Standing side-on',
      ok: armSeen && shoulderRatio(image, aspect) <= MAX_SHOULDER_RATIO,
      fix: TURN_SIDEWAYS,
    },
    {
      id: 'near',
      label: `${side === 'left' ? 'Left' : 'Right'} arm toward the camera`,
      ok: armSeen && (near === null || near === side),
      fix: `Turn around so your ${side} arm faces the camera`,
    },
  ]
  if (camera.brightness != null) {
    checks.push({ id: 'light', label: 'Enough light', ok: camera.brightness >= MIN_BRIGHTNESS, fix: 'Too dark: add light' })
  }
  if (camera.tilt != null) {
    checks.push({
      id: 'tilt',
      label: 'Camera upright',
      ok: camera.tilt <= MAX_TILT_DEG,
      fix: `Stand the camera upright (tipped ${Math.round(camera.tilt)}°)`,
    })
  }
  return checks
}

/** The fixes still needed, most basic first. */
export const failing = (checks: Check[]) => checks.filter((c) => !c.ok).map((c) => c.fix)
