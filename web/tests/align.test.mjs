import assert from 'node:assert/strict'
import { test } from 'node:test'
import { turnWay } from '../build-tests/features/align/turnEstimate.js'
import { ALIGN_FIXES, viewCheck } from '../build-tests/features/align/viewCheck.js'
import { FACE_CAMERA, MAX_SIDE_RATIO, shoulderRatio, TURN_SIDEWAYS } from '../build-tests/features/body/view.js'
import { MOVEMENTS } from '../build-tests/features/movements/catalog.js'
import { movementChecks } from '../build-tests/features/movements/movementChecks.js'

const ASPECT = 16 / 9

/**
 * A trunk seen by the camera: shoulder ratio `ratio`, torso `torso` of the picture height, facing the
 * picture's right (their right arm toward the camera) or left, chest or back turned toward the camera.
 * Arms hang straight down.
 */
function trunk({ ratio = 0, faceRight = true, chest = true, vis = 1, torso = 0.4, nose = true } = {}) {
  const image = Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0, visibility: 0 }))
  const side = faceRight ? 'right' : 'left'
  const near = side === 'right' ? { s: 12, h: 24, e: 14, w: 16 } : { s: 11, h: 23, e: 13, w: 15 }
  const far = side === 'right' ? { s: 11, h: 23 } : { s: 12, h: 24 }
  const facing = faceRight ? 1 : -1
  const width = (ratio * torso) / ASPECT
  const dir = chest ? facing : -facing
  const at = (x, y) => ({ x, y, z: 0, visibility: vis })
  image[near.s] = at(0.5, 0.3)
  image[far.s] = at(0.5 + dir * width, 0.3)
  image[near.h] = at(0.5, 0.3 + torso)
  image[far.h] = at(0.5 + dir * width, 0.3 + torso)
  image[near.e] = at(0.5, 0.45)
  image[near.w] = at(0.5, 0.58)
  if (nose) image[0] = at(0.5 + (dir * width) / 2 + (facing * 0.15 * torso) / ASPECT, 0.2)
  return { image, side }
}

const flexion = MOVEMENTS['shoulder-flexion']
const viewOf = (image, spec, side) => movementChecks(image, spec, side, ASPECT).find((c) => c.id === 'view')

test('turn message: a frame is refused exactly when it was before (side ≤ 0.35, front ≥ 0.55)', () => {
  for (const ratio of [0, 0.2, 0.34, 0.349, 0.351, 0.36, 0.42, 0.6]) {
    for (const chest of [true, false]) {
      const { image, side } = trunk({ ratio, chest })
      const checks = movementChecks(image, flexion, side, ASPECT)
      const inView = checks.find((c) => c.id === 'inView').ok
      assert.equal(checks.find((c) => c.id === 'view').ok, inView && shoulderRatio(image, ASPECT) <= MAX_SIDE_RATIO, `side, ratio ${ratio}`)
      assert.equal(viewCheck(image, flexion, side, ASPECT).ok, ratio < 0.35, `side, ratio ${ratio}`)
    }
  }
  const abduction = MOVEMENTS['shoulder-abduction']
  for (const ratio of [0.3, 0.549, 0.551, 0.6]) {
    const view = viewCheck(trunk({ ratio }).image, abduction, 'left', ASPECT)
    assert.deepEqual(view, { ok: ratio > 0.55, label: 'Facing the camera', fix: FACE_CAMERA }, `front, ratio ${ratio}`)
  }
  assert.equal(viewOf(null, flexion, 'left').ok, false)
  assert.equal(viewCheck(trunk().image, MOVEMENTS['wrist-flexion'], 'left', ASPECT), null)
})

test('turn message: says which way to turn, facing either way', () => {
  for (const faceRight of [true, false]) {
    const chest = trunk({ ratio: 0.4, faceRight, chest: true })
    assert.deepEqual(viewOf(chest.image, flexion, chest.side), { id: 'view', label: 'Standing side-on', ok: false, fix: ALIGN_FIXES.chestAway })
    const back = trunk({ ratio: 0.4, faceRight, chest: false })
    assert.equal(viewOf(back.image, flexion, back.side).fix, ALIGN_FIXES.chestToward)
  }
  assert.equal(ALIGN_FIXES.chestAway, 'Turn your chest a little away from the camera')
  assert.equal(ALIGN_FIXES.chestToward, 'Turn your chest a little toward the camera')
})

test('turn message: "turn sideways" when the way is unknown or the person faces the camera', () => {
  const { image, side } = trunk({ ratio: 0.4, nose: false })
  assert.equal(viewOf(image, flexion, side).fix, TURN_SIDEWAYS)
  const facing = trunk({ ratio: 0.6 })
  assert.equal(viewOf(facing.image, flexion, facing.side).fix, TURN_SIDEWAYS, 'turned past 45°')
  assert.equal(viewOf(null, flexion, 'left').fix, TURN_SIDEWAYS)
})

test('turn way: chest or back toward the camera, facing either way; unknown without the face', () => {
  for (const faceRight of [true, false]) {
    for (const chest of [true, false]) {
      const { image, side } = trunk({ ratio: 0.3, faceRight, chest })
      assert.equal(turnWay(image, side, ASPECT), chest ? 'chest' : 'back', `faceRight ${faceRight} chest ${chest}`)
    }
  }
  const { image, side } = trunk({ ratio: 0.3, nose: false })
  assert.equal(turnWay(image, side, ASPECT), null)
})
