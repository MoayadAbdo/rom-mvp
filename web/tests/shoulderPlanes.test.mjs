import assert from 'node:assert/strict'
import { test } from 'node:test'
import { MOVEMENTS } from '../build-tests/features/movements/catalog.js'
import { movementChecks } from '../build-tests/features/movements/movementChecks.js'
import {
  armOutTowardCamera,
  shoulderAdductionAbduction2D,
  shoulderExtension2D,
  shoulderFlexion2D,
  shoulderExternalRotation2D,
  shoulderInternalRotation2D,
} from '../build-tests/features/shoulder/shoulderPlanes.js'
import { bestSustained } from '../build-tests/features/rom/ZoneHold.js'

const ASPECT = 16 / 9
const point = (x, y, visibility = 0.9) => ({ x, y, z: 0, visibility })
const blank = () => Array.from({ length: 33 }, () => point(0.5, 0.5, 0))
const rad = (deg) => (deg * Math.PI) / 180
/** Picture point `len` (in picture heights) from `from`, at `deg` from straight down toward +x. */
const toward = (from, deg, len) => point(from.x + (len * Math.sin(rad(deg))) / ASPECT, from.y + len * Math.cos(rad(deg)))
const close = (actual, expected, tol = 0.5) =>
  assert.ok(Math.abs(actual - expected) <= tol, `expected ${expected}, got ${actual}`)

/**
 * Side-on, right arm toward the camera. `facing` +1 = looking at the picture's right.
 * `arm` = upper arm angle from straight down, toward the face (forward) when positive.
 * `forearm` = forearm angle from straight down, forward when positive.
 */
function sideOn({ facing = 1, arm = 0, forearm = arm, nose = true } = {}) {
  const p = blank()
  const shoulder = point(0.5, 0.4)
  p[11] = point(0.5, 0.4)
  p[12] = shoulder
  p[23] = point(0.5, 0.7)
  p[24] = point(0.5, 0.7)
  p[0] = nose ? point(0.5 + facing * 0.05, 0.3) : point(0.5, 0.3, 0)
  p[14] = toward(shoulder, facing * arm, 0.16)
  p[16] = toward(p[14], facing * forearm, 0.14)
  p[13] = p[14]
  p[15] = p[16]
  return p
}

/** Facing the camera; the left arm (picture right) at `arm` degrees, outward when positive. */
function front(arm) {
  const p = blank()
  p[0] = point(0.5, 0.3)
  p[11] = point(0.56, 0.4)
  p[12] = point(0.44, 0.4)
  p[23] = point(0.56, 0.7)
  p[24] = point(0.44, 0.7)
  p[13] = toward(p[11], arm, 0.16)
  p[15] = toward(p[13], arm, 0.14)
  p[14] = toward(p[12], 0, 0.16)
  p[16] = toward(p[14], 0, 0.14)
  return p
}

test('extension reads the backward raise, whichever way the person faces', () => {
  for (const facing of [1, -1]) {
    close(shoulderExtension2D(sideOn({ facing, arm: -50 }), 'right', ASPECT), 50)
    close(shoulderExtension2D(sideOn({ facing, arm: 0 }), 'right', ASPECT), 0)
  }
})

test('extension reads negative when the arm is in front, even raised over the top', () => {
  close(shoulderExtension2D(sideOn({ arm: 40 }), 'right', ASPECT), -40)
  close(shoulderExtension2D(sideOn({ arm: 170 }), 'right', ASPECT), -170)
  // Just past straight up still counts as forward, not as a huge backward raise.
  close(shoulderExtension2D(sideOn({ arm: 190 }), 'right', ASPECT), -190)
})

test('flexion: forward is positive, the other way (behind the body) is negative', () => {
  for (const facing of [1, -1]) {
    close(shoulderFlexion2D(sideOn({ facing, arm: 0 }), 'right', ASPECT), 0)
    close(shoulderFlexion2D(sideOn({ facing, arm: 90 }), 'right', ASPECT), 90)
    close(shoulderFlexion2D(sideOn({ facing, arm: 170 }), 'right', ASPECT), 170)
    close(shoulderFlexion2D(sideOn({ facing, arm: -30 }), 'right', ASPECT), -30)
  }
  // Just past straight up still counts as forward.
  close(shoulderFlexion2D(sideOn({ arm: 190 }), 'right', ASPECT), 190)
})

test('flexion is unknown without the face', () => {
  assert.ok(Number.isNaN(shoulderFlexion2D(sideOn({ arm: 90, nose: false }), 'right', ASPECT)))
})

test('extension is unknown without the face', () => {
  assert.ok(Number.isNaN(shoulderExtension2D(sideOn({ arm: -50, nose: false }), 'right', ASPECT)))
})

test('rotation at 90/90: forearm forward 0, up = external, down = internal', () => {
  const at = (forearm) => sideOn({ arm: 90, forearm })
  close(shoulderExternalRotation2D(at(90), 'right', ASPECT), 0)
  close(shoulderExternalRotation2D(at(180), 'right', ASPECT), 90)
  close(shoulderExternalRotation2D(at(200), 'right', ASPECT), 110)
  close(shoulderInternalRotation2D(at(20), 'right', ASPECT), 70)
  close(shoulderInternalRotation2D(at(-10), 'right', ASPECT), 100)
  close(shoulderInternalRotation2D(at(180), 'right', ASPECT), -90)
  for (const facing of [1, -1]) close(shoulderExternalRotation2D(sideOn({ facing, arm: 90, forearm: 150 }), 'right', ASPECT), 60)
})

/** Side-on with the upper arm out to the side toward the camera: elbow level, upper arm short. */
function armOut({ drop = 0, shortBy = 0.05 } = {}) {
  const p = sideOn({ arm: 90, forearm: 90 })
  p[14] = point(0.5 + shortBy / ASPECT, 0.4 + drop)
  p[16] = toward(p[14], 90, 0.14)
  return p
}

test('arm out toward the camera: level and short upper arm only', () => {
  assert.equal(armOutTowardCamera(armOut(), 'right', ASPECT), true)
  assert.equal(armOutTowardCamera(armOut({ drop: 0.12 }), 'right', ASPECT), false, 'elbow dropped')
  assert.equal(armOutTowardCamera(sideOn({ arm: 90, forearm: 90 }), 'right', ASPECT), false, 'arm forward, not out')
})

test('arm out: the elbow may sit up to 0.25 of the torso off shoulder height', () => {
  // The torso here is 0.3 of the picture tall.
  assert.equal(armOutTowardCamera(armOut({ drop: 0.07 }), 'right', ASPECT), true, '0.23: refused at the old 0.20 limit')
  assert.equal(armOutTowardCamera(armOut({ drop: -0.07 }), 'right', ASPECT), true, 'above the shoulder too')
  assert.equal(armOutTowardCamera(armOut({ drop: 0.08 }), 'right', ASPECT), false, '0.27')
})

test('rotation and extension add the face and arm position checks', () => {
  const ids = (checks) => checks.map((c) => c.id)
  const er = movementChecks(armOut(), MOVEMENTS['shoulder-external-rotation'], 'right', ASPECT)
  assert.ok(ids(er).includes('facing') && ids(er).includes('position-arm-out'))
  assert.equal(er.find((c) => c.id === 'position-arm-out').ok, true)
  const ext = movementChecks(sideOn({ nose: false }), MOVEMENTS['shoulder-extension'], 'right', ASPECT)
  assert.equal(ext.find((c) => c.id === 'facing').ok, false)
  assert.ok(!ids(movementChecks(front(0), MOVEMENTS['shoulder-abduction'], 'left', ASPECT)).includes('position-arm-out'))
})

test('start readings keep the position nearest 0°, from either side', () => {
  const samples = [-12, -12, -12, -4, -4, -4, 9, 9, 9].map((angle, i) => ({ t: i * 100, angle }))
  assert.equal(bestSustained(samples, 250, 'nearZero'), -4)
})

const atSide = (a) => (a >= 90 ? a : ((a - 8.9) * 90) / (90 - 8.9))

test('adduction/abduction: 0 at the side, 180 up, negative across the body', () => {
  const reading = (arm) => shoulderAdductionAbduction2D(front(arm), 'left', ASPECT)
  // The model's arm at the side leans out 8.9°: that reading is the 0°.
  close(reading(8.9), 0)
  close(reading(0), atSide(0))
  close(reading(60), atSide(60))
  close(reading(90), 90)
  close(reading(175), 175)
  assert.ok(reading(-30) < -30, 'across the body reads negative')
  close(reading(-30), atSide(-30))
  close(reading(200), 180, 0) // over the head past straight up (hyperabduction)
  close(reading(-60), 0, 0) // further across than 45°: an arm raised across the chest, not counted
  const spec = MOVEMENTS['shoulder-abduction']
  assert.equal(spec.name, 'Shoulder adduction/abduction')
  assert.equal(MOVEMENTS['shoulder-adduction'], undefined, 'one movement, not two')
  assert.match(spec.start.how, /palm facing forward/, 'starts from the anatomical position')
})

test('adduction/abduction works with the back to the camera too (out = away from the other shoulder)', () => {
  for (const arm of [0, 60, 120, 175]) {
    const p = front(arm)
    // Seen from behind the picture is flipped left to right.
    const back = p.map((q) => ({ ...q, x: 1 - q.x }))
    close(shoulderAdductionAbduction2D(back, 'left', ASPECT), atSide(arm))
  }
  // An arm raised across the body above the shoulder is not over the head: not counted.
  close(shoulderAdductionAbduction2D(front(-100), 'left', ASPECT), 0, 0)
})

test('rotation accepts an unsure elbow and wrist (score 0.3 up); other movements keep 0.5', () => {
  const unsure = () => {
    const p = sideOn({ arm: 90, forearm: 180 })
    p[14] = { ...p[14], visibility: 0.42 }
    p[16] = { ...p[16], visibility: 0.42 }
    return p
  }
  const hidden = (spec) => movementChecks(unsure(), spec, 'right', ASPECT).some((c) => !c.ok && /whole arm/i.test(c.label + ' ' + (c.fix ?? '')))
  assert.equal(hidden(MOVEMENTS['shoulder-external-rotation']), false)
  assert.equal(hidden(MOVEMENTS['shoulder-internal-rotation']), false)
  assert.equal(hidden(MOVEMENTS['shoulder-flexion']), true)
  // Under 0.3 is still not seen, even for rotation.
  const gone = sideOn({ arm: 90, forearm: 180 })
  gone[14] = { ...gone[14], visibility: 0.2 }
  assert.equal(movementChecks(gone, MOVEMENTS['shoulder-external-rotation'], 'right', ASPECT).some((c) => !c.ok && /whole arm/i.test(c.label + ' ' + (c.fix ?? ''))), true)
})

test('rotation uses a remembered facing when the nose is hidden; the check passes with it', () => {
  const p = sideOn({ arm: 90, forearm: 180, nose: false })
  assert.ok(Number.isNaN(shoulderExternalRotation2D(p, 'right', ASPECT)), 'no facing, no angle')
  close(shoulderExternalRotation2D(p, 'right', ASPECT, 1), 90)
  close(shoulderInternalRotation2D(sideOn({ arm: 90, forearm: 20, nose: false }), 'right', ASPECT, 1), 70)
  const facingOk = (facing) => movementChecks(p, MOVEMENTS['shoulder-external-rotation'], 'right', ASPECT, {}, null, facing).find((c) => c.id === 'facing').ok
  assert.equal(facingOk(undefined), false)
  assert.equal(facingOk(1), true)
  assert.equal(facingOk(null), false)
  assert.equal(MOVEMENTS['shoulder-external-rotation'].remembersFacing, true)
  assert.equal(MOVEMENTS['shoulder-flexion'].remembersFacing, undefined, 'flexion still reads the nose each frame')
})
