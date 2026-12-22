import assert from 'node:assert/strict'
import { test } from 'node:test'
import { movementSpec, MOVEMENTS } from '../build-tests/features/movements/catalog.js'
import { ELBOW_AT_SIDE_FIX, failing, movementChecks } from '../build-tests/features/movements/movementChecks.js'
import { BACK_AT_SIDE, ElbowAtSide, LEAVES_SIDE, startHoldOf } from '../build-tests/features/elbow/elbowAtSide.js'
import { elbowFlexion2D } from '../build-tests/features/elbow/elbowAngle.js'
import { shoulderFlexion2D } from '../build-tests/features/shoulder/shoulderPlanes.js'
import { RomSession, SESSION_DEFAULTS } from '../build-tests/features/rom/RomSession.js'

const ASPECT = 16 / 9
const ELBOW = MOVEMENTS['elbow-flexion']
const point = (x, y, visibility = 0.9) => ({ x, y, z: 0, visibility })
const rad = (d) => (d * Math.PI) / 180

/**
 * Side-on, facing the picture's right, right arm toward the camera. `arm` = upper arm from straight
 * down, forward when positive; the elbow bent `bend`° forward. `face` false = the face not seen.
 */
function sideOn({ arm = 0, bend = 90, face = true } = {}) {
  const p = Array.from({ length: 33 }, () => point(0.5, 0.5, 0))
  p[0] = point(0.56, 0.32, face ? 0.9 : 0)
  p[11] = point(0.5, 0.42)
  p[12] = point(0.51, 0.42)
  p[23] = point(0.5, 0.72)
  p[24] = point(0.51, 0.72)
  const at = (from, deg, len) => point(from.x + (len * Math.sin(rad(deg))) / ASPECT, from.y + len * Math.cos(rad(deg)))
  p[14] = at(p[12], arm, 0.14)
  p[16] = at(p[14], arm + bend, 0.13)
  p[13] = p[14]
  p[15] = p[16]
  return p
}

/** A check that has held the start pose at these upper-arm angles, its reading taken. */
function heldAt(degs, side = 'right') {
  const atSide = new ElbowAtSide()
  for (const arm of degs) atSide.update(sideOn({ arm, bend: 0 }), side, ASPECT, 'holding')
  return atSide
}
const bend = (atSide, arm, side = 'right') => atSide.update(sideOn({ arm }), side, ASPECT, 'done')

test('no reference yet: the check passes wherever the arm is', () => {
  const atSide = new ElbowAtSide()
  assert.equal(atSide.update(sideOn({ arm: 80 }), 'right', ASPECT, null), true, 'before the start hold')
  assert.equal(atSide.update(sideOn({ arm: 80 }), 'right', ASPECT, 'holding'), true, 'during it')
  assert.equal(new ElbowAtSide().update(sideOn({ arm: 80 }), 'right', ASPECT, 'done'), true, 'no start frames seen')
})

test('inside 30° of the arm\'s own start passes, forward or back', () => {
  assert.equal(LEAVES_SIDE, 30)
  const atSide = heldAt([22, 22, 22])
  assert.equal(bend(atSide, 22 + 29.5), true)
  assert.equal(bend(atSide, 22 - 29.5), true)
  assert.equal(bend(atSide, 22), true)
})

test('30° or more forward or back fails, with "Keep your elbow at your side"', () => {
  assert.equal(bend(heldAt([22]), 22 + 30.5), false, 'forward')
  assert.equal(bend(heldAt([22]), 22 - 30.5), false, 'back')
  // Measured against the arm's own start (22° forward here), not against straight down.
  assert.equal(bend(heldAt([22]), 45), true)

  const image = sideOn({ arm: 60 })
  const checks = movementChecks(image, ELBOW, 'right', ASPECT, {}, { straight: null, angle: elbowFlexion2D(image, 'right', ASPECT), atSide: false })
  const check = checks.find((c) => c.id === 'position-at-side')
  assert.equal(check.ok, false)
  assert.deepEqual(failing(checks), [ELBOW_AT_SIDE_FIX], 'the banner shows it')
  assert.equal(ELBOW_AT_SIDE_FIX, 'Keep your elbow at your side')
  const good = movementChecks(image, ELBOW, 'right', ASPECT, {}, { straight: null, angle: 90, atSide: true })
  assert.deepEqual(failing(good), [])
})

test('after failing, it passes again only below 25°', () => {
  assert.equal(BACK_AT_SIDE, 25)
  const atSide = heldAt([0])
  assert.equal(bend(atSide, 30.5), false)
  assert.equal(bend(atSide, 27), false, 'still off')
  assert.equal(bend(atSide, 25.5), false, 'still off')
  assert.equal(bend(atSide, 24.5), true, 'back')
  assert.equal(bend(atSide, 27), true, 'under 30° again')
  assert.equal(bend(atSide, -30.5), false)
  assert.equal(bend(atSide, -26), false)
  assert.equal(bend(atSide, -24.5), true)
})

test('facing unknown (NaN) or the arm unseen passes, and teaches nothing', () => {
  assert.ok(Number.isNaN(shoulderFlexion2D(sideOn({ arm: 40, face: false }), 'right', ASPECT)))
  const atSide = heldAt([0])
  assert.equal(bend(atSide, 40), false)
  assert.equal(atSide.update(sideOn({ arm: 40, face: false }), 'right', ASPECT, 'done'), true)
  assert.equal(atSide.update(null, 'right', ASPECT, 'done'), true)

  const blind = new ElbowAtSide()
  blind.update(sideOn({ arm: 60, face: false }), 'right', ASPECT, 'holding')
  blind.update(null, 'right', ASPECT, 'holding')
  blind.update(sideOn({ arm: 10 }), 'right', ASPECT, 'holding')
  assert.equal(bend(blind, 39.5), true, 'only seen frames set the start')
  assert.equal(bend(blind, 40.5), false)
})

test('the reference is the start hold\'s median; a restarted hold or a new session starts over', () => {
  const atSide = heldAt([10, 12, 90, 11, 13])
  assert.equal(bend(atSide, 12 + 29.5), true, 'one stray frame does not move it')
  assert.equal(bend(atSide, 12 + 30.5), false)

  const restarted = heldAt([60, 60, 60])
  restarted.update(sideOn({ arm: 60 }), 'right', ASPECT, null)
  restarted.update(sideOn({ arm: 0, bend: 0 }), 'right', ASPECT, 'holding')
  assert.equal(bend(restarted, 29.5), true)
  assert.equal(bend(restarted, 30.5), false)

  restarted.update(sideOn(), 'right', ASPECT, null)
  assert.equal(bend(restarted, 80), true, 'new session: no reference')
})

test('each arm has its own reference', () => {
  const atSide = heldAt([0], 'right')
  for (let i = 0; i < 3; i++) atSide.update(sideOn({ arm: 40, bend: 0 }), 'left', ASPECT, 'holding')
  assert.equal(bend(atSide, 45, 'right'), false)
  assert.equal(bend(atSide, 45, 'left'), true)
  atSide.reset()
  assert.equal(bend(atSide, 45, 'right'), true)
})

const FPS = 30
function play(session, atSide, seconds, pose) {
  let t = (play.t ??= 0)
  let ok = true
  for (let i = 0; i < Math.round(seconds * FPS); i++) {
    t += 1000 / FPS
    const image = sideOn(pose)
    const arm = session.state().arm ?? 'right'
    ok = atSide.update(image, arm, ASPECT, startHoldOf(session.state(), arm))
    session.update(elbowFlexion2D(image, 'right', ASPECT), ok, t)
  }
  play.t = t
  return { state: session.state(), ok }
}

test('in a session: the start hold sets the reference, the bend step is checked against it', () => {
  const session = new RomSession()
  const atSide = new ElbowAtSide()
  session.begin(['right', 'left'], { maxStart: ELBOW.maxStart, minChange: ELBOW.minChange, minEndAlone: ELBOW.minEndAlone })
  const hang = { arm: 25, bend: 0 }
  assert.equal(startHoldOf(play(session, atSide, 1.1, hang).state, 'right'), null, 'setup')
  assert.equal(startHoldOf(play(session, atSide, SESSION_DEFAULTS.settleMs / 1000 - 0.2, hang).state, 'right'), null, 'settling')
  const holding = play(session, atSide, 1, hang).state
  assert.equal(startHoldOf(holding, 'right'), 'holding')
  assert.equal(startHoldOf(holding, 'left'), null)
  assert.equal(play(session, atSide, 2.5, hang).state.phase, 'celebrate')
  assert.equal(startHoldOf(session.state(), 'right'), 'done')
  play(session, atSide, 1.6, hang)
  assert.equal(session.state().steps[session.state().stepIndex].pose, 'end')
  // This person hangs the arm 25° forward: 50° is still at the side, 60° is not.
  assert.equal(play(session, atSide, 0.2, { arm: 50, bend: 120 }).ok, true)
  assert.equal(play(session, atSide, 0.2, { arm: 60, bend: 120 }).ok, false)
})

test('the elbow reading is unchanged by the check', () => {
  assert.equal(ELBOW.angle, elbowFlexion2D)
  for (const arm of [0, 50]) assert.ok(Math.abs(ELBOW.angle(sideOn({ arm, bend: 90 }), 'right', ASPECT) - 90) < 1e-6)
})

test('other movements get no elbow-at-side check', () => {
  const arm = { straight: null, angle: 90, atSide: false }
  const ids = Object.keys(MOVEMENTS).flatMap((id) => [movementSpec(id, 'upright'), movementSpec(id, 'table')])
  for (const spec of ids.filter((s) => s.id !== 'elbow-flexion')) {
    const image = sideOn({ arm: 60 })
    const checks = movementChecks(image, spec, 'right', ASPECT, {}, arm)
    assert.ok(!checks.some((c) => c.id === 'position-at-side'), spec.id)
    assert.deepEqual(checks, movementChecks(image, spec, 'right', ASPECT, {}, null), spec.id)
  }
})
