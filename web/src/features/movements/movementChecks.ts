import { checkFraming, FRAMING_MESSAGES, type FramingRule } from '../../framing/checkFraming'
import type { Point3D } from '../../geometry/types'
import { MIN_VISIBILITY } from '../../thresholds'
import { facingSign, nearSide } from '../body/nearSide'
import type { Side } from '../body/side'
import { FACE_CAMERA, MAX_SIDE_RATIO, MIN_FRONT_RATIO, shoulderRatio, TURN_SIDEWAYS } from '../body/view'
import { MAX_TILT_DEG, MIN_BRIGHTNESS } from '../setup/setupChecks'
import type { MovementSpec } from './types'

export interface Check {
  id: 'person' | 'inView' | 'distance' | 'view' | 'near' | 'facing' | `position-${string}` | 'headroom' | 'light' | 'tilt'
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

/** Wrist movements need the camera closer: the forearm, not the trunk, sets the size (big enough for clear hand points). */
function framingRule(spec: MovementSpec, side: Side): FramingRule {
  return spec.view === 'hand'
    ? // The elbow often sits at the bottom edge on a laptop: inside the picture is enough.
      { required: spec.required(side), sizeRef: [ELBOW[side], WRIST[side]], minSize: 0.18, maxSize: 0.75, margin: 0 }
    : { required: spec.required(side), sizeRef: [SHOULDER[side], HIP[side]], minSize: 0.25, maxSize: 0.6, margin: 0.02 }
}

export const HAND_FIXES = {
  elbow: 'Sit back so your elbow is in the picture',
  hand: 'Keep your whole hand in clear view',
}

/** For wrist movements, say which part is missing: the elbow (too close) or the hand. */
function handViewFix(image: Point3D[] | null, side: Side, margin: number): string {
  const elbow = image?.[ELBOW[side]]
  const inside = (p: Point3D | undefined) => !!p && p.visibility >= MIN_VISIBILITY && p.x > margin && p.x < 1 - margin && p.y > margin && p.y < 1 - margin
  return inside(elbow) ? HAND_FIXES.hand : HAND_FIXES.elbow
}
const IN_VIEW_LABEL = { side: 'Whole arm and hip in view', front: 'Arms and hips in view', hand: 'Forearm and hand in view' }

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
      label: IN_VIEW_LABEL[spec.view],
      ok: inView,
      fix: spec.view === 'hand' ? handViewFix(image, side, 0) : (framing[0] ?? FRAMING_MESSAGES.hidden),
    },
    {
      id: 'distance',
      label: 'Right distance',
      ok: inView && !has(FRAMING_MESSAGES.closer) && !has(FRAMING_MESSAGES.back),
      fix: has(FRAMING_MESSAGES.back) ? FRAMING_MESSAGES.back : FRAMING_MESSAGES.closer,
    },
  ]
  if (spec.view === 'side') checks.push({ id: 'view', label: 'Standing side-on', ok: inView && ratio <= MAX_SIDE_RATIO, fix: TURN_SIDEWAYS })
  if (spec.view === 'front') checks.push({ id: 'view', label: 'Facing the camera', ok: inView && ratio >= MIN_FRONT_RATIO, fix: FACE_CAMERA })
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
  for (const rule of spec.positions ?? []) {
    checks.push({ id: `position-${rule.id}`, label: rule.label, ok: inView && image !== null && rule.ok(image, side, aspect), fix: rule.fix })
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
