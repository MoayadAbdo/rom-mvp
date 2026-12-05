import assert from 'node:assert/strict'
import { test } from 'node:test'
import { MOVEMENTS } from '../build-tests/features/movements/catalog.js'
import { BEND_ACROSS_FIX, movementChecks } from '../build-tests/features/movements/movementChecks.js'
import { armLengths, bendsAcross, StraightArm } from '../build-tests/features/elbow/straightArm.js'
import { elbowFlexion2D } from '../build-tests/features/elbow/elbowAngle.js'

const ASPECT = 16 / 9
const point = (x, y, visibility = 0.9) => ({ x, y, z: 0, visibility })
const rad = (d) => (d * Math.PI) / 180

/**
 * Person side-on, right arm toward the camera. The elbow bends `bend`° forward; `toward` = how far the
 * bend plane is turned toward the camera (0 = square to it, so a forward bend shows at full length).
 * Upper arm 0.15, forearm 0.13 picture heights; trunk 0.3. `pointing` tips the upper arm toward the camera.
 */
function sideOn({ bend = 0, toward = 0, pointing = 0 } = {}) {
  const p = Array.from({ length: 33 }, () => point(0.5, 0.5, 0.9))
  p[0] = point(0.56, 0.2)
  p[11] = point(0.5, 0.3)
  p[12] = point(0.5, 0.3)
  p[23] = point(0.5, 0.6)
  p[24] = point(0.5, 0.6)
  const shoulder = p[12]
  const upper = 0.15 * Math.cos(rad(pointing))
  const elbow = point(shoulder.x, shoulder.y + upper)
  // forearm: forward (picture +x) by sin(bend), down by cos(bend); the forward part shrinks by cos(toward)
  const fx = 0.13 * Math.sin(rad(bend)) * Math.cos(rad(toward))
  const fy = 0.13 * Math.cos(rad(bend))
  p[14] = elbow
  p[16] = point(elbow.x + fx / ASPECT, elbow.y + fy)
  p[13] = p[14]
  p[15] = p[16]
  return p
}

test('arm lengths are measured against the trunk', () => {
  const l = armLengths(sideOn(), 'right', ASPECT)
  assert.ok(Math.abs(l.upper - 0.5) < 1e-6 && Math.abs(l.fore - 0.13 / 0.3) < 1e-6)
})

test('straight lengths are learned only while the arm is straight', () => {
  const arm = new StraightArm()
  for (let i = 0; i < 10; i++) arm.update(sideOn({ bend: 60 }), 'right', ASPECT, 60)
  assert.equal(arm.lengths('right'), null, 'bent frames teach nothing')
  for (let i = 0; i < 10; i++) arm.update(sideOn(), 'right', ASPECT, 3)
  assert.ok(Math.abs(arm.lengths('right').fore - 0.13 / 0.3) < 1e-6)
  assert.equal(arm.lengths('left'), null)
})

test('a forward bend seen side-on passes; one toward the camera, or the upper arm pointing at it, is refused', () => {
  const straight = armLengths(sideOn(), 'right', ASPECT)
  const check = (pose) => bendsAcross(sideOn(pose), 'right', ASPECT, straight, elbowFlexion2D(sideOn(pose), 'right', ASPECT))
  assert.equal(check({ bend: 90 }), true)
  assert.equal(check({ bend: 90, toward: 70 }), false, 'forearm points at the camera')
  assert.equal(check({ bend: 90, pointing: 60 }), false, 'upper arm points at the camera')
  assert.equal(check({ bend: 10 }), null, 'barely bent: nothing to check')
  assert.equal(bendsAcross(sideOn({ bend: 90 }), 'right', ASPECT, null, 90), null, 'not seen straight yet')
})

test('the elbow movement lists the bend check, with a plain fix', () => {
  const spec = MOVEMENTS['elbow-flexion']
  const straight = armLengths(sideOn(), 'right', ASPECT)
  const bad = sideOn({ bend: 90, toward: 70 })
  const checks = movementChecks(bad, spec, 'right', ASPECT, {}, { straight, angle: elbowFlexion2D(bad, 'right', ASPECT) })
  const bend = checks.find((c) => c.id === 'bend-across')
  assert.equal(bend.ok, false)
  assert.equal(bend.fix, BEND_ACROSS_FIX)
  assert.ok(!movementChecks(bad, MOVEMENTS['shoulder-flexion'], 'right', ASPECT, {}, { straight, angle: 90 }).some((c) => c.id === 'bend-across'))
})
