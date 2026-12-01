import { checkFraming, FRAMING_MESSAGES, type FramingRule } from '../../framing/checkFraming'
import type { Point3D } from '../../geometry/types'
import { facingSign, nearSide } from '../body/nearSide'
import type { Side } from '../body/side'
import { FACE_CAMERA, MAX_SIDE_RATIO, MIN_FRONT_RATIO, shoulderRatio, TURN_SIDEWAYS } from '../body/view'
import { MAX_TILT_DEG, MIN_BRIGHTNESS } from '../setup/setupChecks'
import type { MovementSpec } from './types'

export interface Check {
  id: 'person' | 'inView' | 'distance' | 'view' | 'near' | 'facing' | 'position' | 'headroom' | 'light' | 'tilt'
  label: string
  ok: boolean
  /** What to do when not ok. */
  fix: string
}

export interface Camera {
  tilt?: number | null
  brightness?: number | null
}

const SHOULDER = { left: 11, right: 12 } as const
const ELBOW = { left: 13, right: 14 } as const
const WRIST = { left: 15, right: 16 } as const
const HIP = { left: 23, right: 24 } as const
/** Free space to keep above a straight raised arm, as a fraction of picture height. */
const HEADROOM_MARGIN = 0.02

export const STEP_INTO_VIEW = 'Step into view of the camera'

function framingRule(spec: MovementSpec, side: Side): FramingRule {
  return { required: spec.required(side), sizeRef: [SHOULDER[side], HIP[side]], minSize: 0.25, maxSize: 0.6, margin: 0.02 }
}

/** Would a straight arm raised overhead stay inside the picture? Uses the arm's length on screen. */
function hasHeadroom(image: Point3D[], side: Side, aspect: number): boolean {
  const [s, e, w] = [SHOULDER[side], ELBOW[side], WRIST[side]].map((i) => image[i])
  const length = (a: Point3D, b: Point3D) => Math.hypot((a.x - b.x) * aspect, a.y - b.y)
  return s.y - (length(s, e) + length(e, w)) >= HEADROOM_MARGIN
}

/** Everything that must be right before a reading can be trusted, in the order to fix it. */
export function movementChecks(
  image: Point3D[] | null,
  spec: MovementSpec,
  side: Side,
  aspect: number,
  camera: Camera = {},
): Check[] {
  const framing = checkFraming(image, framingRule(spec, side), aspect)
  const has = (message: string) => framing.includes(message)
  const seen = image !== null
  const inView = seen && !has(FRAMING_MESSAGES.hidden) && !has(FRAMING_MESSAGES.edge)
  const ratio = shoulderRatio(image, aspect)
  const armName = side === 'left' ? 'Left' : 'Right'

  const checks: Check[] = [
    { id: 'person', label: 'Person in view', ok: seen, fix: STEP_INTO_VIEW },
    {
      id: 'inView',
      label: spec.view === 'side' ? 'Whole arm and hip in view' : 'Arms and hips in view',
      ok: inView,
      fix: framing[0] ?? FRAMING_MESSAGES.hidden,
    },
    {
      id: 'distance',
      label: 'Right distance',
      ok: inView && !has(FRAMING_MESSAGES.closer) && !has(FRAMING_MESSAGES.back),
      fix: has(FRAMING_MESSAGES.back) ? FRAMING_MESSAGES.back : FRAMING_MESSAGES.closer,
    },
    spec.view === 'side'
      ? { id: 'view', label: 'Standing side-on', ok: inView && ratio <= MAX_SIDE_RATIO, fix: TURN_SIDEWAYS }
      : { id: 'view', label: 'Facing the camera', ok: inView && ratio >= MIN_FRONT_RATIO, fix: FACE_CAMERA },
  ]
  if (spec.view === 'side') {
    const near = image ? nearSide(image, aspect) : null
    checks.push({
      id: 'near',
      label: `${armName} arm toward the camera`,
      ok: inView && (near === null || near === side),
      fix: `Turn around so your ${side} arm faces the camera`,
    })
  }
  if (spec.needsFacing) {
    checks.push({
      id: 'facing',
      label: 'Face seen from the side',
      ok: inView && image !== null && facingSign(image, aspect) !== null,
      fix: 'Keep your face in view, looking straight ahead',
    })
  }
  if (spec.position) {
    const rule = spec.position
    checks.push({ id: 'position', label: rule.label, ok: inView && image !== null && rule.ok(image, side, aspect), fix: rule.fix })
  }
  if (spec.headroom) {
    checks.push({
      id: 'headroom',
      label: 'Room above your head',
      ok: inView && image !== null && hasHeadroom(image, side, aspect),
      fix: 'Move back so your raised arm stays in view',
    })
  }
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
export const failing = (checks: Check[]) => [...new Set(checks.filter((c) => !c.ok).map((c) => c.fix))]
