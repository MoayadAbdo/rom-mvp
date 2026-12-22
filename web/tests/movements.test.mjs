import assert from 'node:assert/strict'
import { test } from 'node:test'
import { nearSide } from '../build-tests/features/body/nearSide.js'
import { pickSide } from '../build-tests/features/body/pickSide.js'
import { elbowFlexion2D } from '../build-tests/features/elbow/elbowAngle.js'
import { MOVEMENTS } from '../build-tests/features/movements/catalog.js'
import { failing, movementChecks } from '../build-tests/features/movements/movementChecks.js'
import { shoulderRaise2D } from '../build-tests/features/shoulder/shoulderAngle.js'
import { shoulderAdductionAbduction2D } from '../build-tests/features/shoulder/shoulderPlanes.js'

const ASPECT = 16 / 9
const point = (x, y, visibility = 0.9) => ({ x, y, z: 0, visibility })
const blank = () => Array.from({ length: 33 }, () => point(0.5, 0.5, 0))
const ids = (checks) => checks.filter((c) => !c.ok).map((c) => c.id)

/** Side-on, facing the picture's right; right elbow bent 90°, arm hanging from a low shoulder. */
function sideOn() {
  const p = blank()
  p[0] = point(0.56, 0.32) // nose
  p[11] = point(0.5, 0.42)
  p[12] = point(0.51, 0.42)
  p[13] = point(0.5, 0.56)
  p[14] = point(0.51, 0.56)
  p[15] = point(0.6, 0.56)
  p[16] = point(0.51 + 0.14 / ASPECT, 0.56)
  p[23] = point(0.5, 0.72)
  p[24] = point(0.51, 0.72)
  return p
}

/**
 * Facing the camera; the person's right arm (on the picture's left) raised sideways.
 * Hips sit straight below the shoulders here, so "hanging" is exactly 0°.
 */
function facing({ raised = 90, hipInset = 0 } = {}) {
  const p = blank()
  const rad = (raised * Math.PI) / 180
  const arm = 0.14
  p[0] = point(0.5, 0.32)
  p[11] = point(0.56, 0.42) // left shoulder, picture right
  p[12] = point(0.44, 0.42) // right shoulder, picture left
  p[13] = point(0.56, 0.56)
  p[15] = point(0.56, 0.7)
  p[14] = point(0.44 - (Math.sin(rad) * arm) / ASPECT, 0.42 + Math.cos(rad) * arm)
  p[16] = point(0.44 - (Math.sin(rad) * 2 * arm) / ASPECT, 0.42 + Math.cos(rad) * 2 * arm)
  p[23] = point(0.56 - hipInset, 0.72)
  p[24] = point(0.44 + hipInset, 0.72)
  return p
}

test('elbow angle uses the picture shape (16:9) correctly', () => {
  assert.equal(Math.round(elbowFlexion2D(sideOn(), 'right', ASPECT)), 90)
})

test('shoulder raise: hanging 0°, straight out 90°, straight up 180°', () => {
  for (const raised of [0, 45, 90, 135, 175]) {
    assert.equal(Math.round(shoulderRaise2D(facing({ raised }), 'right', ASPECT)), raised)
  }
})

test('side raise is measured from the spine line, so narrower hips do not add degrees', () => {
  const atSide = (a) => (a >= 90 ? a : ((a - 8.9) * 90) / (90 - 8.9))
  for (const raised of [0, 45, 90, 175]) {
    const reading = shoulderAdductionAbduction2D(facing({ raised, hipInset: 0.02 }), 'right', ASPECT)
    assert.equal(Math.round(reading), Math.round(atSide(raised)))
  }
  // The same-side shoulder→hip line leans in and would read a hanging arm a few degrees out.
  const sameSide = shoulderRaise2D(facing({ raised: 0, hipInset: 0.02 }), 'right', ASPECT)
  assert.ok(sameSide > 3 && sameSide < 12, `${sameSide}`)
})

test('near arm: facing right means the right arm is nearest; unknown without a face', () => {
  assert.equal(nearSide(sideOn(), ASPECT), 'right')
  const p = sideOn()
  p[0] = point(0.56, 0.32, 0.1)
  assert.equal(nearSide(p, ASPECT), null)
  assert.equal(pickSide(sideOn(), 'auto', 'left', ASPECT), 'right')
  assert.equal(pickSide(sideOn(), 'left', 'left', ASPECT), 'left')
})

test('elbow, side view: good position passes; the far arm is flagged', () => {
  assert.deepEqual(ids(movementChecks(sideOn(), MOVEMENTS['elbow-flexion'], 'right', ASPECT)), [])
  const far = movementChecks(sideOn(), MOVEMENTS['elbow-flexion'], 'left', ASPECT)
  assert.ok(failing(far).some((f) => f.includes('left arm faces the camera')), failing(far).join('; '))
})

test('side raise needs a front view; a side-on person is told to face the camera', () => {
  assert.ok(!ids(movementChecks(facing(), MOVEMENTS['shoulder-abduction'], 'right', ASPECT)).includes('view'))
  assert.ok(ids(movementChecks(sideOn(), MOVEMENTS['shoulder-abduction'], 'right', ASPECT)).includes('view'))
})

test('forward raise needs a side view', () => {
  assert.ok(ids(movementChecks(facing(), MOVEMENTS['shoulder-flexion'], 'right', ASPECT)).includes('view'))
})

test('shoulder moves need room above the head for the raised arm', () => {
  const low = facing()
  assert.ok(!ids(movementChecks(low, MOVEMENTS['shoulder-abduction'], 'right', ASPECT)).includes('headroom'))
  const high = facing()
  for (const p of high) p.y -= 0.2 // whole person higher in the picture
  assert.ok(ids(movementChecks(high, MOVEMENTS['shoulder-abduction'], 'right', ASPECT)).includes('headroom'))
})

test('no person: only "step into view" is reported', () => {
  assert.deepEqual(failing(movementChecks(null, MOVEMENTS['elbow-flexion'], 'left', ASPECT)).slice(0, 1), ['Step into view of the camera'])
})

test('every movement in the catalog has texts, limits and a normal range', () => {
  for (const m of Object.values(MOVEMENTS)) {
    assert.ok(m.start.title && m.end.title && m.start.result && m.end.result, m.id)
    assert.ok(m.maxStart > 0 && m.minChange > 0 && m.minEndAlone > m.minChange, m.id)
    assert.ok(m.normal === null || m.normal.end > m.normal.start, m.id)
  }
})
