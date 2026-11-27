import assert from 'node:assert/strict'
import { test } from 'node:test'
import { elbowFlexion2D } from '../build-tests/features/elbow/elbowAngle.js'
import { elbowIssues } from '../build-tests/features/elbow/elbowFraming.js'
import { nearSide } from '../build-tests/features/elbow/nearSide.js'
import { pickSide } from '../build-tests/features/elbow/pickSide.js'

const point = (x, y, visibility = 0.9) => ({ x, y, z: 0, visibility })

/** A side-on person facing the picture's right (nose right of the shoulders), right arm bent 90°. */
function sideOnFacingRight() {
  const p = Array.from({ length: 33 }, () => point(0.5, 0.5, 0))
  p[0] = point(0.56, 0.2) // nose
  p[11] = point(0.5, 0.3) // left shoulder (far)
  p[12] = point(0.51, 0.3) // right shoulder (near)
  p[13] = point(0.5, 0.45)
  p[14] = point(0.51, 0.45) // right elbow, straight below the shoulder
  p[15] = point(0.6, 0.45)
  p[16] = point(0.51 + 0.15 / (16 / 9), 0.45) // right wrist, straight forward: 90°
  p[23] = point(0.5, 0.6)
  p[24] = point(0.51, 0.6)
  return p
}

test('facing right means the right arm is nearest', () => assert.equal(nearSide(sideOnFacingRight()), 'right'))

test('no answer when the face is not seen', () => {
  const p = sideOnFacingRight()
  p[0] = point(0.56, 0.2, 0.1)
  assert.equal(nearSide(p), null)
})

test('auto follows the near arm; a manual choice is kept', () => {
  assert.equal(pickSide(sideOnFacingRight(), 'auto', 'left'), 'right')
  assert.equal(pickSide(sideOnFacingRight(), 'left', 'left'), 'left')
})

test('auto keeps the current arm when it cannot tell', () => {
  const p = sideOnFacingRight()
  p[0] = point(0.505, 0.2)
  assert.equal(pickSide(p, 'auto', 'left'), 'left')
})

test('picking the far arm gives a warning', () => {
  const issues = elbowIssues(sideOnFacingRight(), 'left', 16 / 9)
  assert.ok(issues.some((i) => i.includes('left arm faces the camera')), issues.join('; '))
})

test('the near arm in a good side view has no issues', () => {
  assert.deepEqual(elbowIssues(sideOnFacingRight(), 'right', 16 / 9), [])
})

test('2D angle uses the picture shape (16:9) correctly', () => {
  assert.equal(Math.round(elbowFlexion2D(sideOnFacingRight(), 'right', 16 / 9)), 90)
})
