import assert from 'node:assert/strict'
import { test } from 'node:test'
import { MOVEMENTS } from '../build-tests/features/movements/catalog.js'
import { HAND_FIXES, movementChecks } from '../build-tests/features/movements/movementChecks.js'
import { jointFromAddress, JOINTS, offered } from '../build-tests/features/movements/joints.js'
import { fistTowardCamera, forearmSupination2D, KNUCKLE_LINE_OFFSET, knuckleLineAngle } from '../build-tests/features/forearm/forearmAngle.js'
import { RomSession } from '../build-tests/features/rom/RomSession.js'
import { switchText } from '../build-tests/features/rom/prompts.js'
import { HAND } from '../build-tests/features/wrist/handIndex.js'
import { endOnHandBox } from '../build-tests/features/wrist/handBox.js'

const ASPECT = 16 / 9
const point = (x, y, visibility = 0.9) => ({ x, y, z: 0, visibility })
const rad = (d) => (d * Math.PI) / 180
const close = (actual, expected, tol = 0.5) => assert.ok(Math.abs(actual - expected) <= tol, `expected ${expected}, got ${actual}`)
const SUP = MOVEMENTS['forearm-supination']
const PRON = MOVEMENTS['forearm-pronation']

/**
 * Facing the camera, forearm pointing at it: the fist seen end-on, centred on the arm's wrist.
 * `turn` = the knuckle line's picture angle from straight up (clockwise, degrees); `bone` = the
 * hand's wrist → middle knuckle as a share of the knuckle line (short when end-on).
 */
function endOn({ side = 'right', turn = 0, knuckles = 0.12, bone = 0.3 } = {}) {
  const p = Array.from({ length: 54 }, () => point(0.5, 0.5, 0))
  p[side === 'right' ? 12 : 11] = point(side === 'right' ? 0.4 : 0.6, 0.3)
  const wrist = point(side === 'right' ? 0.42 : 0.58, 0.62)
  p[side === 'right' ? 16 : 15] = wrist
  const half = knuckles / 2
  const along = (len, deg) => ({ x: (len * Math.sin(rad(deg))) / ASPECT, y: -len * Math.cos(rad(deg)) })
  const tip = along(half, turn)
  p[HAND.middleKnuckle] = point(wrist.x, wrist.y)
  p[HAND.indexKnuckle] = point(wrist.x + tip.x, wrist.y + tip.y)
  p[HAND.littleKnuckle] = point(wrist.x - tip.x, wrist.y - tip.y)
  // The hand's wrist sits behind the fist, off to the palm side; often scored low.
  const back = along(bone * knuckles, turn + 90)
  p[HAND.wrist] = point(wrist.x + back.x, wrist.y + back.y, 0.3)
  return p
}

/** The knuckle line's picture angle for a true rotation (degrees, + = supination) of this arm. */
const turnFor = (side, supination) => (side === 'right' ? -1 : 1) * (supination + KNUCKLE_LINE_OFFSET)

test('knuckle line angle: from straight up, clockwise positive, in the picture shape', () => {
  close(knuckleLineAngle(endOn({ turn: 0 }), ASPECT), 0)
  close(knuckleLineAngle(endOn({ turn: 45 }), ASPECT), 45)
  close(knuckleLineAngle(endOn({ turn: -100 }), ASPECT), -100)
})

test('supination is positive: a right palm turning up turns the line toward the picture left', () => {
  // Frames are not mirrored: the person's right side is on the picture's left.
  for (const side of ['right', 'left']) {
    for (const truth of [-80, -30, 0, 45, 80]) {
      close(forearmSupination2D(endOn({ side, turn: turnFor(side, truth) }), side, ASPECT), truth)
      close(PRON.angle(endOn({ side, turn: turnFor(side, truth) }), side, ASPECT), -truth)
    }
  }
  assert.ok(forearmSupination2D(endOn({ turn: -60 }), 'right', ASPECT) > 0, 'counter-clockwise = palm up, right arm')
  assert.ok(forearmSupination2D(endOn({ side: 'left', turn: 60 }), 'left', ASPECT) > 0, 'clockwise = palm up, left arm')
})

test('a thumb-up fist reads about 0°: the knuckle line\'s own tilt is taken off', () => {
  close(SUP.angle(endOn({ turn: -KNUCKLE_LINE_OFFSET }), 'right', ASPECT), 0)
  // A knuckle line that is exactly upright reads as a little pronation.
  close(SUP.angle(endOn({ turn: 0 }), 'right', ASPECT), -KNUCKLE_LINE_OFFSET)
})

test('fist toward the camera: short hand bone next to the knuckle line', () => {
  assert.equal(fistTowardCamera(endOn({ bone: 0.3 }), ASPECT), true)
  assert.equal(fistTowardCamera(endOn({ bone: 0.9 }), ASPECT), true)
  assert.equal(fistTowardCamera(endOn({ bone: 1.4 }), ASPECT), false, 'hand seen from the side')
  // The check doesn't care how far the fist has turned.
  assert.equal(fistTowardCamera(endOn({ bone: 0.3, turn: -95 }), ASPECT), true)
})

test('end-on checks: all pass in the textbook pose, with no body view check', () => {
  const checks = movementChecks(endOn(), SUP, 'right', ASPECT)
  assert.ok(checks.every((c) => c.ok), JSON.stringify(checks.filter((c) => !c.ok)))
  const ids = checks.map((c) => c.id)
  assert.ok(!ids.includes('view') && !ids.includes('near'))
  assert.ok(ids.includes('position-fist'))
  assert.equal(movementChecks(endOn({ bone: 1.5 }), SUP, 'right', ASPECT).find((c) => c.id === 'position-fist').ok, false)
})

test('end-on checks do not need the hand\'s wrist point (it hides behind the fist)', () => {
  const p = endOn()
  p[HAND.wrist] = point(p[HAND.wrist].x, p[HAND.wrist].y, 0.05)
  assert.ok(movementChecks(p, SUP, 'right', ASPECT).every((c) => c.ok))
})

test('end-on: the knuckle line sets the distance, and a missing shoulder says sit back', () => {
  const far = movementChecks(endOn({ knuckles: 0.04 }), SUP, 'right', ASPECT).find((c) => c.id === 'distance')
  assert.equal(far.ok, false)
  assert.equal(far.fix, 'Move closer')
  const p = endOn()
  p[12] = point(0.4, -0.05, 0.2)
  assert.equal(movementChecks(p, SUP, 'right', ASPECT).find((c) => c.id === 'inView').fix, HAND_FIXES.shoulder)
})

test('forearm stays hidden (coming soon) unless ?dev=1', () => {
  const forearm = JOINTS.find((j) => j.id === 'forearm')
  assert.deepEqual(offered(forearm, ''), [])
  assert.deepEqual(offered(forearm, '?dev=1'), ['forearm-supination', 'forearm-pronation'])
  assert.equal(jointFromAddress('?joint=forearm'), null)
  assert.equal(jointFromAddress('?joint=forearm&dev=1').id, 'forearm')
  assert.equal(jointFromAddress('?movement=forearm-pronation'), null)
})

test('the end-on first look holds a fist centred on the wrist, sized from shoulder to wrist', () => {
  const box = endOnHandBox({ x: 400, y: 200 }, { x: 420, y: 500 })
  close((box.x1 + box.x2) / 2, 420)
  close((box.y1 + box.y2) / 2, 500)
  // Upper arm ~300 px; a fist end-on is about half that, closer to the camera than the elbow.
  assert.ok(box.x2 - box.x1 >= 0.75 * 300 && box.x2 - box.x1 <= 300)
})

test('end-on, the app looks for the hand from the shoulder and follows it on its knuckles alone, sure from 0.1', async () => {
  const { WithHand } = await import('../build-tests/vision/hand/WithHand.js')
  const image = Array.from({ length: 33 }, () => point(0.5, 0.5, 0.9))
  image[12] = point(0.4, 0.2)
  image[14] = point(0.41, 0.48, 0.2) // elbow hidden behind the fist
  image[16] = point(0.42, 0.5)
  const body = { track: async () => ({ image, people: 1 }), lockAt() {}, dispose() {} }
  const boxes = []
  // A fist at the arm's wrist (420, 500); its own wrist point is unsure, the index knuckle scores only
  // 0.15 (enough end-on), the rest are sure.
  const hand = {
    find: async (_v, box) => {
      boxes.push(box)
      return Array.from({ length: 21 }, (_, k) => ({ x: 430 + 4 * (k % 5), y: 480 + 6 * Math.floor(k / 5), score: k === 0 ? 0.05 : k === 5 ? 0.15 : 0.8 }))
    },
    dispose() {},
  }
  const tracker = new WithHand(body, hand)
  tracker.side = 'right'
  tracker.endOn = true
  const video = { videoWidth: 1000, videoHeight: 1000 }
  const frame = await tracker.track(video, 0)
  await tracker.track(video, 33)
  const centre = (b) => [(b.x1 + b.x2) / 2, (b.y1 + b.y2) / 2]
  assert.deepEqual(centre(boxes[0]), [420, 500], 'first look on the wrist')
  close(boxes[0].x2 - boxes[0].x1, 0.8 * Math.hypot(20, 300), 1)
  assert.equal(boxes.length, 2, 'followed, not looked for twice')
  assert.deepEqual(centre(boxes[1]), [438, 492], 'second look is centred on the fist found')
  assert.ok(frame.image[HAND.indexKnuckle].visibility >= 0.5, 'a 0.15 knuckle counts as seen end-on')
  assert.ok(frame.image[HAND.wrist].visibility < 0.5)
})

test('a whole supination run: thumb up, then palm up, read with the movement\'s own limits', () => {
  const session = new RomSession()
  session.begin(['right'], { maxStart: SUP.maxStart, minChange: SUP.minChange, minEndAlone: SUP.minEndAlone })
  const reading = (truth, t) => SUP.angle(endOn({ turn: turnFor('right', truth + 3 * Math.sin(t / 150)) }), 'right', ASPECT)
  let s
  let t = 0
  for (; t < 10000; t += 33) {
    s = session.update(reading(0, t), true, t)
    if (s.results.right.start !== null) break
  }
  for (; t < 30000; t += 33) {
    s = session.update(reading(s.phase === 'step' ? 78 : 0, t), true, t)
    if (s.results.right.end !== null) break
  }
  close(s.results.right.start, 0, 3)
  close(s.results.right.end, 78, 3.5)
})

test('switching arms asks to point the other forearm at the camera', () => {
  assert.equal(switchText(SUP, 'left').title, 'Now your left arm')
  assert.match(switchText(SUP, 'left').sub, /forearm at the camera/)
})
