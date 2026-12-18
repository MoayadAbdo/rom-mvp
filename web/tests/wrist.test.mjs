import assert from 'node:assert/strict'
import { test } from 'node:test'
import { movementSpec, MOVEMENTS } from '../build-tests/features/movements/catalog.js'
import { movementChecks } from '../build-tests/features/movements/movementChecks.js'
import { switchText } from '../build-tests/features/rom/prompts.js'
import { HAND } from '../build-tests/features/wrist/handIndex.js'
import { handBox } from '../build-tests/features/wrist/handBox.js'
import {
  forearmLevel,
  forearmUpright,
  handEdgeOn,
  PALM_WAY,
  wristDeviation2D,
  wristFlexion2D,
} from '../build-tests/features/wrist/wristPlanes.js'

const ASPECT = 16 / 9
const point = (x, y, visibility = 0.9) => ({ x, y, z: 0, visibility })
const rad = (d) => (d * Math.PI) / 180
/** A point `len` picture heights from `p` at `deg` from straight down, toward +x when positive. */
const from = (p, deg, len) => point(p.x + (len * Math.sin(rad(deg))) / ASPECT, p.y + len * Math.cos(rad(deg)))
const close = (actual, expected, tol = 0.5) => assert.ok(Math.abs(actual - expected) <= tol, `expected ${expected}, got ${actual}`)

/**
 * Body + hand picture points. Forearm from the elbow at `forearm`° (from straight down), hand bent
 * by `bend`° (positive turns it toward smaller angles: +x for an upright forearm, down for one pointing +x). `spread` = knuckle spread as a share of the hand bone;
 * `littleWay` and `thumbWay` = which side (+1 = +x side of the bone) the little finger and thumb sit on.
 */
function arm({ side = 'right', forearm = 180, bend = 0, spread = 0.7, littleWay = 1, thumbWay = 1 } = {}) {
  const p = Array.from({ length: 54 }, () => point(0.5, 0.5, 0))
  const elbow = point(0.5, 0.8)
  const wrist = from(elbow, forearm, 0.3)
  const handDir = forearm - bend
  const knuckle = from(wrist, handDir, 0.12)
  const across = (k, way) => from(knuckle, handDir + 90 * way * -1, k * 0.12)
  p[side === 'right' ? 14 : 13] = elbow
  p[side === 'right' ? 16 : 15] = wrist
  p[HAND.wrist] = wrist
  p[HAND.middleKnuckle] = knuckle
  p[HAND.littleKnuckle] = across(spread / 2, littleWay)
  p[HAND.indexKnuckle] = across(spread / 2, -littleWay)
  p[HAND.thumbBase] = from(wrist, handDir + 70 * -thumbWay, 0.05)
  p[HAND.thumbKnuckle] = from(wrist, handDir + 50 * -thumbWay, 0.08)
  return p
}

test('upright flexion: right palm faces the picture right, so bending that way is flexion', () => {
  const flexion = wristFlexion2D(PALM_WAY.upright)
  close(flexion(arm({ bend: 40 }), 'right', ASPECT), 40)
  close(flexion(arm({ bend: -30 }), 'right', ASPECT), -30)
  // The left hand's palm faces the other way.
  close(flexion(arm({ side: 'left', bend: -40 }), 'left', ASPECT), 40)
})

test('table flexion: palm down, so the hand bending down is flexion', () => {
  const flexion = wristFlexion2D(PALM_WAY.table)
  // Forearm level, pointing right (90°); bending down = toward 0°.
  close(flexion(arm({ forearm: 90, bend: 35 }), 'right', ASPECT), 35)
  close(flexion(arm({ forearm: 90, bend: -20 }), 'right', ASPECT), -20)
})

test('deviation: toward the little finger is positive, whichever side it is on', () => {
  close(wristDeviation2D(arm({ bend: 25, littleWay: 1 }), 'right', ASPECT), 25)
  close(wristDeviation2D(arm({ bend: 25, littleWay: -1 }), 'right', ASPECT), -25)
  close(wristDeviation2D(arm({ bend: 0 }), 'right', ASPECT), 0)
})

test('forearm checks: upright and level', () => {
  assert.equal(forearmUpright(arm({ forearm: 180 }), 'right', ASPECT), true)
  assert.equal(forearmUpright(arm({ forearm: 125 }), 'right', ASPECT), false)
  assert.equal(forearmUpright(arm({ forearm: 0 }), 'right', ASPECT), false, 'pointing down')
  assert.equal(forearmLevel(arm({ forearm: 90 }), 'right', ASPECT), true)
  assert.equal(forearmLevel(arm({ forearm: 180 }), 'right', ASPECT), false)
})

test('hand checks: edge-on', () => {
  assert.equal(handEdgeOn(arm({ spread: 0.2 }), ASPECT), true)
  assert.equal(handEdgeOn(arm({ spread: 0.7 }), ASPECT), false)
})

test('both setups exist for every wrist movement, with their own rules and figures', () => {
  for (const id of ['wrist-flexion', 'wrist-extension', 'wrist-ulnar-deviation', 'wrist-radial-deviation']) {
    const up = movementSpec(id, 'upright')
    const table = movementSpec(id, 'table')
    assert.equal(up.usesHand, true)
    assert.equal(up.view, 'hand')
    assert.notEqual(up.figure, table.figure)
    assert.ok(up.normal.end > 0)
  }
  assert.equal(movementSpec('elbow-flexion', 'table'), MOVEMENTS['elbow-flexion'])
  assert.deepEqual(movementSpec('wrist-flexion', 'upright').positions.map((r) => r.id), ['upright', 'across', 'edge-on'])
  assert.deepEqual(movementSpec('wrist-flexion', 'table').positions.map((r) => r.id), ['level', 'across', 'edge-on'])
  assert.deepEqual(movementSpec('wrist-ulnar-deviation', 'table').positions.map((r) => r.id), ['across', 'square'])
})

test('wrist checks: no body view check, the forearm sets the distance, position rules listed', () => {
  const spec = movementSpec('wrist-ulnar-deviation', 'upright')
  const ids = movementChecks(arm({ spread: 0.7 }), spec, 'right', ASPECT).map((c) => c.id)
  assert.ok(!ids.includes('view') && !ids.includes('near'))
  assert.ok(ids.includes('position-upright') && ids.includes('position-square'))
  const checks = movementChecks(arm({ spread: 0.7 }), spec, 'right', ASPECT)
  assert.ok(checks.every((c) => c.ok), JSON.stringify(checks.filter((c) => !c.ok)))
})

test('the first-look box holds the hand even with the wrist bent 90° either way', () => {
  // Forearm 100 px straight up; the hand (75 px) bent fully to the side ends 75 px from the wrist.
  const box = handBox({ x: 100, y: 300 }, { x: 100, y: 200 })
  const pad = 1.25 // the model pads the box
  const half = (pad * (box.x2 - box.x1)) / 2
  const cx = (box.x1 + box.x2) / 2
  const cy = (box.y1 + box.y2) / 2
  for (const tip of [{ x: 175, y: 200 }, { x: 25, y: 200 }, { x: 100, y: 125 }]) {
    assert.ok(Math.abs(tip.x - cx) <= half && Math.abs(tip.y - cy) <= half, JSON.stringify(tip))
  }
})

test('the app follows the hand: after one good find it looks where the hand was', async () => {
  const { WithHand } = await import('../build-tests/vision/hand/WithHand.js')
  const image = Array.from({ length: 33 }, () => point(0.5, 0.5, 0.9))
  image[13] = point(0.3, 0.8)
  image[15] = point(0.3, 0.5)
  const body = { track: async () => ({ image, people: 1 }), lockAt() {}, dispose() {} }
  const boxes = []
  // A hand starting at the arm's wrist (300, 500), bent off to the side, found with good scores.
  const hand = {
    find: async (_v, box) => {
      boxes.push(box)
      return { points: Array.from({ length: 21 }, (_, k) => ({ x: 300 + 10 * (k % 5), y: 470 - 5 * Math.floor(k / 5), score: 0.8 })), pointScores: true }
    },
    dispose() {},
  }
  const tracker = new WithHand(body, hand)
  tracker.side = 'left'
  const video = { videoWidth: 1000, videoHeight: 1000 }
  await tracker.track(video, 0)
  await tracker.track(video, 33)
  const centre = (b) => [(b.x1 + b.x2) / 2, (b.y1 + b.y2) / 2]
  assert.deepEqual(centre(boxes[1]), [320, 460], 'second look is centred on the hand found')
  assert.notDeepEqual(centre(boxes[0]), centre(boxes[1]))
})

test('a "hand" whose wrist is far from the arm (a face, say) is not taken', async () => {
  const { WithHand } = await import('../build-tests/vision/hand/WithHand.js')
  const image = Array.from({ length: 33 }, () => point(0.5, 0.5, 0.9))
  image[13] = point(0.3, 0.8)
  image[15] = point(0.3, 0.5)
  const body = { track: async () => ({ image, people: 1 }), lockAt() {}, dispose() {} }
  // Arm's wrist at (300, 500); this "hand" starts 200 px away, on a 300 px forearm.
  const hand = { find: async () => ({ points: Array.from({ length: 21 }, () => ({ x: 500, y: 500, score: 0.9 })), pointScores: true }), dispose() {} }
  const tracker = new WithHand(body, hand)
  tracker.side = 'left'
  const frame = await tracker.track({ videoWidth: 1000, videoHeight: 1000 }, 0)
  assert.ok(frame.image.slice(33).every((p) => p.visibility === 0))
})

test('switching hands says hand, not arm', () => {
  assert.equal(switchText(movementSpec('wrist-flexion', 'upright'), 'left').title, 'Now your left hand')
})

test('wrist warning names what is missing: the elbow when too close, else the hand', async () => {
  const { HAND_FIXES } = await import('../build-tests/features/movements/movementChecks.js')
  const spec = movementSpec('wrist-flexion', 'upright')
  const fix = (img) => movementChecks(img, spec, 'right', ASPECT).find((c) => c.id === 'inView').fix
  const noElbow = arm()
  noElbow[14] = point(0.5, 1.05, 0.2)
  assert.equal(fix(noElbow), HAND_FIXES.elbow)
  const noHand = arm()
  noHand[HAND.middleKnuckle] = point(0.5, 0.2, 0.1)
  assert.equal(fix(noHand), HAND_FIXES.hand)
})

test('deviation stays true when the hand also bends toward the camera (it looks shorter)', () => {
  // True 30° tilt toward the little finger; then the hand tips 40° toward the camera, so its
  // length along the forearm shrinks in the picture while the knuckle width stays.
  const p = arm({ bend: 30, littleWay: 1, spread: 1 / 1.45 })
  const wrist = p[HAND.wrist]
  const k = p[HAND.middleKnuckle]
  const along = (k.y - wrist.y) * Math.cos(rad(40))
  p[HAND.middleKnuckle] = point(k.x, wrist.y + along)
  const plainAngle = (Math.atan2(Math.abs((k.x - wrist.x) * ASPECT), Math.abs(along)) * 180) / Math.PI
  assert.ok(plainAngle > 35, `a plain picture angle would read ${plainAngle.toFixed(1)}°`)
  close(wristDeviation2D(p, 'right', ASPECT), 30, 1.5)
})

test('a palm seen at a slant is refused for deviation (it would read low), square-on passes', async () => {
  const { handSquareOn } = await import('../build-tests/features/wrist/wristPlanes.js')
  const square = arm({ bend: 0, spread: 1 / 1.45 })
  assert.equal(handSquareOn(square, ASPECT), true)
  // Seen 50° slanted across the knuckles (laptop camera looking at a hand on the table).
  const slanted = arm({ bend: 0, spread: (1 / 1.45) * Math.cos(rad(50)) })
  assert.equal(handSquareOn(slanted, ASPECT), false)
  const ids = movementChecks(slanted, movementSpec('wrist-ulnar-deviation', 'table'), 'right', ASPECT).filter((c) => !c.ok).map((c) => c.id)
  assert.ok(ids.includes('position-square'))
})

test('a forearm pointing at the camera (looks short next to the hand) is refused', async () => {
  const { forearmAcross } = await import('../build-tests/features/wrist/wristPlanes.js')
  assert.equal(forearmAcross(arm(), 'right', ASPECT), true, 'forearm 0.3, hand 0.12: 2.5x')
  const pointing = arm()
  pointing[16] = point(pointing[14].x, pointing[14].y - 0.12) // forearm looks only 0.12 long
  pointing[HAND.wrist] = pointing[16]
  pointing[HAND.middleKnuckle] = point(pointing[16].x, pointing[16].y - 0.12)
  assert.equal(forearmAcross(pointing, 'right', ASPECT), false)
})

test('with a hand finder, a close-up hand is found with no arm in view (fingers)', async () => {
  const { WithHand } = await import('../build-tests/vision/hand/WithHand.js')
  const body = { track: async () => null, lockAt() {}, dispose() {} } // no person found at all
  const boxes = []
  // A clear, big hand: wrist at (500, 800), middle knuckle 200 px above it.
  const hand = {
    find: async (_v, box) => {
      boxes.push(box)
      return { points: Array.from({ length: 21 }, (_, k) => ({ x: 450 + 5 * k, y: k === 9 ? 600 : 800 - 10 * k, score: 0.9 })), pointScores: true }
    },
    dispose() {},
  }
  const finder = { findAll: async () => [{ x1: 400, y1: 400, x2: 600, y2: 850, score: 0.9 }, { x1: 10, y1: 10, x2: 60, y2: 60, score: 0.8 }], dispose() {} }
  const tracker = new WithHand(body, hand, finder)
  tracker.side = 'left'
  tracker.lookWithoutArm = true
  const frame = await tracker.track({ videoWidth: 1000, videoHeight: 1000 }, 0)
  assert.equal(boxes[0].x1, 400, 'looked in the biggest hand found')
  assert.ok(frame.image[33].visibility > 0, 'hand points kept')
})

test('with a hand finder and the arm in view, the hand nearest that wrist is used', async () => {
  const { WithHand } = await import('../build-tests/vision/hand/WithHand.js')
  const image = Array.from({ length: 33 }, () => point(0.5, 0.5, 0.9))
  image[13] = point(0.3, 0.8)
  image[15] = point(0.3, 0.5) // left wrist at (300, 500), forearm 300 px
  const body = { track: async () => ({ image, people: 1 }), lockAt() {}, dispose() {} }
  const boxes = []
  const hand = { find: async (_v, box) => (boxes.push(box), null), dispose() {} }
  const other = { x1: 650, y1: 400, x2: 750, y2: 500, score: 0.95 } // the other hand
  const mine = { x1: 260, y1: 380, x2: 360, y2: 480, score: 0.7 }
  const tracker = new WithHand(body, hand, { findAll: async () => [other, mine], dispose() {} })
  tracker.side = 'left'
  await tracker.track({ videoWidth: 1000, videoHeight: 1000 }, 0)
  assert.deepEqual(boxes[0], mine)
})

test('close-up (fingers, hand test): the hand found by the finder is taken even with the arm in view and short', async () => {
  const { WithHand } = await import('../build-tests/vision/hand/WithHand.js')
  const image = Array.from({ length: 33 }, () => point(0.5, 0.5, 0.9))
  image[13] = point(0.3, 0.62)
  image[15] = point(0.3, 0.6) // forearm pointing at the camera: 20 px long
  const body = { track: async () => ({ image, people: 1 }), lockAt() {}, dispose() {} }
  const hand = { find: async () => ({ points: Array.from({ length: 21 }, (_, k) => ({ x: 600 + 4 * k, y: k === 9 ? 450 : 650 - 8 * k, score: 0.9 })), pointScores: true }), dispose() {} }
  const finder = { findAll: async () => [{ x1: 540, y1: 300, x2: 720, y2: 700, score: 0.9 }], dispose() {} }
  const tracker = new WithHand(body, hand, finder)
  tracker.side = 'left'
  tracker.lookWithoutArm = true
  const frame = await tracker.track({ videoWidth: 1000, videoHeight: 1000 }, 0)
  assert.ok(frame.image[33].visibility > 0, 'the hand is kept, 300 px from the wrist of the short arm')
})
