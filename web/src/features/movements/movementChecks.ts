import { bendsAcross, type ArmLengths } from '../elbow/straightArm'
import { checkFraming, FRAMING_MESSAGES, type FramingRule } from '../../framing/checkFraming'
import type { Point3D } from '../../geometry/types'
import { MIN_VISIBILITY } from '../../thresholds'
import { facingSign, nearSide } from '../body/nearSide'
import type { Side } from '../body/side'
import { viewCheck } from '../align/viewCheck'
import { MAX_TILT_DEG, MIN_BRIGHTNESS } from '../setup/setupChecks'
import { HAND } from '../wrist/handIndex'
import type { MovementSpec } from './types'

export interface Check {
  id: 'person' | 'inView' | 'distance' | 'view' | 'near' | 'facing' | `position-${string}` | 'bend-across' | 'headroom' | 'light' | 'tilt'
  label: string
  ok: boolean
  /** What to do when not ok. */
  fix: string
}

export interface Camera {
  tilt?: number | null
  brightness?: number | null
  /** The video's real height in pixels: a trunk too small in it can't be judged side-on or facing. */
  pixelsTall?: number | null
}

/** The measured arm for the elbow's checks: its straight lengths (learned at the start) and this frame's angle. */
export interface ArmState {
  straight: ArmLengths | null
  angle: number | null
  /** False once the upper arm has left the side (see elbow/elbowAtSide). */
  atSide?: boolean
}

export const BEND_ACROSS_FIX = 'Bend your elbow straight forward, not toward the camera'
export const ELBOW_AT_SIDE_FIX = 'Keep your elbow at your side'

const SHOULDER = { left: 11, right: 12 } as const
const ELBOW = { left: 13, right: 14 } as const
const WRIST = { left: 15, right: 16 } as const
const HIP = { left: 23, right: 24 } as const
/** Free space to keep above a straight raised arm, as a fraction of picture height. */
const HEADROOM_MARGIN = 0.02

export const STEP_INTO_VIEW = 'Step into view of the camera'

/**
 * Wrist movements need the camera closer: the forearm, not the trunk, sets the size (big enough for
 * clear hand points). Seen end-on the forearm looks short, so the knuckle line sets it: 0.06 of the
 * picture height is ~43 px at 720p, the size of FreiHAND's knuckle lines. Fingers need it closer
 * still, sized by the hand (wrist → middle knuckle): at 0.12 of the picture height a 480p camera
 * gives the hand as many pixels as the FreiHAND pictures the finger readings were tested on.
 */
function framingRule(spec: MovementSpec, side: Side): FramingRule {
  return { ...baseFramingRule(spec, side), lowerLimits: spec.lowerLimits?.(side) }
}

function baseFramingRule(spec: MovementSpec, side: Side): FramingRule {
  const required = spec.required(side)
  if (spec.view === 'end-on') return { required, sizeRef: [HAND.indexKnuckle, HAND.littleKnuckle], minSize: 0.06, maxSize: 0.35, margin: 0 }
  if (spec.view === 'fingers') return { required, sizeRef: [HAND.wrist, HAND.middleKnuckle], minSize: 0.12, maxSize: 0.4, margin: 0 }
  return spec.view === 'hand'
    ? // The elbow often sits at the bottom edge on a laptop: inside the picture is enough. No "too close"
      // limit: a forearm lying across the picture is longer than the picture is tall, and being close
      // doesn't hurt as long as everything stays inside.
      { required, sizeRef: [ELBOW[side], WRIST[side]], minSize: 0.18, maxSize: Infinity, margin: 0 }
    : { required, sizeRef: [SHOULDER[side], HIP[side]], minSize: 0.25, maxSize: 0.6, margin: 0.02 }
}

export const HAND_FIXES = {
  elbow: 'Sit back so your elbow is in the picture',
  shoulder: 'Sit back so your shoulder is in the picture',
  hand: 'Keep your whole hand in clear view',
  closeUp: 'Hold your hand up in front of the camera',
}

/**
 * For hand movements, say which part is missing: the elbow, or the shoulder when the forearm points
 * at the camera (too close), or the hand.
 */
function handViewFix(image: Point3D[] | null, spec: MovementSpec, side: Side, margin: number): string {
  const anchor = spec.view === 'end-on' ? 'shoulder' : 'elbow'
  const point = image?.[(anchor === 'shoulder' ? SHOULDER : ELBOW)[side]]
  const inside = (p: Point3D | undefined) => !!p && p.visibility >= MIN_VISIBILITY && p.x > margin && p.x < 1 - margin && p.y > margin && p.y < 1 - margin
  return inside(point) ? HAND_FIXES.hand : HAND_FIXES[anchor]
}
const IN_VIEW_LABEL = {
  side: 'Whole arm and hip in view',
  front: 'Arms and hips in view',
  hand: 'Forearm and hand in view',
  'end-on': 'Shoulder and hand in view',
  fingers: 'Hand in view',
}
/** Fingers: the hand finder needs no arm, so never ask for the elbow; just for the hand. */
function fingersViewFix(image: Point3D[] | null): string {
  const handFound = (image?.[HAND.wrist]?.visibility ?? 0) >= MIN_VISIBILITY
  return handFound ? HAND_FIXES.hand : HAND_FIXES.closeUp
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
  arm: ArmState | null = null,
  /** The remembered facing, for movements that keep it (undefined = read it from this frame's nose). */
  facing?: 1 | -1 | null,
): Check[] {
  const framing = checkFraming(image, framingRule(spec, side), aspect)
  const has = (message: string) => framing.includes(message)
  const seen = image !== null
  const inView = seen && !has(FRAMING_MESSAGES.hidden) && !has(FRAMING_MESSAGES.edge)
  const armName = side === 'left' ? 'Left' : 'Right'

  const checks: Check[] = [
    { id: 'person', label: 'Person in view', ok: seen, fix: STEP_INTO_VIEW },
    {
      id: 'inView',
      label: IN_VIEW_LABEL[spec.view],
      ok: inView,
      fix:
        spec.view === 'fingers'
          ? fingersViewFix(image)
          : spec.view === 'hand' || spec.view === 'end-on'
            ? handViewFix(image, spec, side, 0)
            : (framing[0] ?? FRAMING_MESSAGES.hidden),
    },
    {
      id: 'distance',
      label: 'Right distance',
      ok: inView && !has(FRAMING_MESSAGES.closer) && !has(FRAMING_MESSAGES.back),
      fix: has(FRAMING_MESSAGES.back) ? FRAMING_MESSAGES.back : FRAMING_MESSAGES.closer,
    },
  ]
  const view = viewCheck(image, spec, side, aspect, camera.pixelsTall ?? null)
  if (view) checks.push({ id: 'view', label: view.label, ok: inView && view.ok, fix: view.fix })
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
      ok: inView && image !== null && (facing === undefined ? facingSign(image, aspect) : facing) !== null,
      fix: 'Keep your face in view, looking straight ahead',
    })
  }
  for (const rule of spec.positions ?? []) {
    checks.push({ id: `position-${rule.id}`, label: rule.label, ok: inView && image !== null && rule.ok(image, side, aspect), fix: rule.fix })
  }
  if (spec.checksBend && image !== null && arm) {
    checks.push({ id: 'position-at-side', label: 'Elbow at your side', ok: inView && arm.atSide !== false, fix: ELBOW_AT_SIDE_FIX })
    const across = bendsAcross(image, side, aspect, arm.straight, arm.angle)
    checks.push({ id: 'bend-across', label: 'Elbow bends across the camera\'s view', ok: inView && across !== false, fix: BEND_ACROSS_FIX })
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
