import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fingerBend2D, fingerJoint, thumbBend2D, thumbJoint } from '../build-tests/features/fingers/fingerAngle.js'
import { MOVEMENTS } from '../build-tests/features/movements/catalog.js'
import { FINGER_EDGE } from '../build-tests/features/movements/fingerMovements.js'
import { JOINTS } from '../build-tests/features/movements/joints.js'
import { movementChecks } from '../build-tests/features/movements/movementChecks.js'
import { limbName, switchText } from '../build-tests/features/rom/prompts.js'
import { HAND_BASE } from '../build-tests/features/wrist/handIndex.js'

const ASPECT = 16 / 9
const point = (x, y, visibility = 1) => ({ x, y, z: 0, visibility })
const rad = (d) => (d * Math.PI) / 180
const close = (actual, expected, tol = 0.5) => assert.ok(Math.abs(actual - expected) <= tol, `expected ${expected}, got ${actual}`)
/** A point `len` picture heights from `p`, `deg` clockwise from straight up on screen. */
const step = (p, deg, len, visibility = 1) => point(p.x + (len * Math.sin(rad(deg))) / ASPECT, p.y - len * Math.cos(rad(deg)), visibility)

/**
 * Body (unseen) + hand, fingers pointing up. Each finger bends by `bends` = [MP, PIP, DIP] degrees,
 * turning anticlockwise on screen when `way` = -1 (toward the picture's left), clockwise when +1.
 * `spread` = knuckle spread across the picture, as a share of the hand's length (wrist → middle knuckle).
 */
function hand({ bends = [0, 0, 0], way = -1, spread = 0.1, size = 0.2, score = 1, thumb = [0, 0], thumbWay = -1 } = {}) {
  const p = Array.from({ length: HAND_BASE + 21 }, () => point(0.5, 0.5, 0))
  const wrist = point(0.5, 0.8, score)
  p[HAND_BASE] = wrist
  const knuckles = [5, 9, 13, 17]
  knuckles.forEach((k, i) => {
    const across = (i - 1.5) * (spread / 3) * size
    let at = point(wrist.x + across / ASPECT, wrist.y - size, score)
    p[HAND_BASE + k] = at
    let dir = 0
    for (let j = 0; j < 3; j++) {
      dir += way * bends[j]
      at = step(at, dir, [0.45, 0.28, 0.22][j] * size, score)
      p[HAND_BASE + k + j + 1] = at
    }
  })
  // Thumb: from the wrist, leaning out to the right; bends by `thumb` = [MP, IP].
  let at = step(wrist, 35, 0.25 * size, score)
  p[HAND_BASE + 1] = at
  let dir = 35
  for (let j = 0; j < 3; j++) {
    dir += j === 0 ? 0 : thumbWay * thumb[j - 1]
    at = step(at, dir, 0.3 * size, score)
    p[HAND_BASE + 2 + j] = at
  }
  return p
}

test('joint points: wrist–knuckle–PIP for MP, then along the finger; thumb from its base', () => {
  assert.deepEqual(fingerJoint('index', 'mp'), [33, 38, 39])
  assert.deepEqual(fingerJoint('middle', 'pip'), [42, 43, 44])
  assert.deepEqual(fingerJoint('little', 'dip'), [51, 52, 53])
  assert.deepEqual(thumbJoint('mp'), [34, 35, 36])
  assert.deepEqual(thumbJoint('ip'), [35, 36, 37])
})

test('finger bend from the thumb side: right palm faces left, so bending left is flexion', () => {
  const bend = (joint, img, side = 'right') => fingerBend2D(fingerJoint('index', joint), 'thumb')(img, side, ASPECT)
  // Seen exactly side-on, the knuckles stack up (spread 0), so wrist → knuckle is straight up.
  const img = hand({ bends: [30, 60, 20], way: -1, spread: 0 })
  close(bend('mp', img), 30)
  close(bend('pip', img), 60)
  close(bend('dip', img), 20)
  // Bending the other way (past straight) reads negative, so it never counts as flexion.
  close(bend('mp', hand({ bends: [15, 0, 0], way: 1, spread: 0 })), -15)
  // The left hand is the mirror image: its palm faces right from the thumb side.
  close(bend('pip', hand({ bends: [0, 45, 0], way: 1 }), 'left'), 45)
})

test('finger bend from the little-finger side turns the other way', () => {
  const bend = fingerBend2D(fingerJoint('little', 'pip'), 'little')
  close(bend(hand({ bends: [0, 50, 0], way: 1 }), 'right', ASPECT), 50)
  close(bend(hand({ bends: [0, 50, 0], way: -1 }), 'left', ASPECT), 50)
})

test('only the joint itself must be seen: an unsure wrist does not stop a PIP reading', () => {
  const spec = MOVEMENTS['index-pip']
  const img = hand({ bends: [0, 40, 0] })
  img[HAND_BASE] = { ...img[HAND_BASE], visibility: 0.3 }
  const checks = movementChecks(img, spec, 'right', ASPECT)
  assert.ok(checks.every((c) => c.ok), JSON.stringify(checks.filter((c) => !c.ok)))
  // The joint's own point unsure: not in view (and the app takes no reading from it).
  img[HAND_BASE + 6] = { ...img[HAND_BASE + 6], visibility: 0.3 }
  assert.equal(movementChecks(img, spec, 'right', ASPECT).find((c) => c.id === 'inView').ok, false)
})

test('thumb bend: toward the little finger is flexion, palm or back toward the camera', () => {
  const mp = thumbBend2D(thumbJoint('mp'))
  const ip = thumbBend2D(thumbJoint('ip'))
  // Little finger on the right (spread > 0 puts knuckle 17 right); thumb on the right too here, so
  // build the palm-on hand with the little finger on the left: negative spread.
  const palm = hand({ spread: -0.8, thumb: [30, 50], thumbWay: -1 })
  close(mp(palm, 'right', ASPECT), 30)
  close(ip(palm, 'right', ASPECT), 50)
  // Mirror the picture (the back of the hand toward the camera): still flexion.
  const mirrored = palm.map((p) => ({ ...p, x: 1 - p.x }))
  close(mp(mirrored, 'left', ASPECT), 30)
  close(ip(hand({ spread: -0.8, thumb: [0, 20], thumbWay: 1 }), 'right', ASPECT), -20)
})

test('every thumb and finger movement: hand model, close-up view, form ranges, own figure', () => {
  const ends = { mp: 90, pip: 100, dip: 90 }
  for (const finger of ['index', 'middle', 'ring', 'little']) {
    for (const level of ['mp', 'pip', 'dip']) {
      const spec = MOVEMENTS[`${finger}-${level}`]
      assert.equal(spec.view, 'fingers')
      assert.equal(spec.usesHand, true)
      assert.equal(spec.normal.end, ends[level])
      assert.equal(spec.figure, `finger-${level}`)
      assert.deepEqual(spec.positions.map((r) => r.id), ['side-on'])
    }
  }
  assert.equal(MOVEMENTS['thumb-mp'].normal.end, 50)
  assert.equal(MOVEMENTS['thumb-ip'].normal.end, 80)
  assert.deepEqual(MOVEMENTS['thumb-ip'].positions.map((r) => r.id), ['palm-on'])
  // The measured finger is the one nearest the camera; middle and ring are told to keep the front one straight.
  assert.deepEqual(FINGER_EDGE, { index: 'thumb', middle: 'thumb', ring: 'little', little: 'little' })
  assert.match(MOVEMENTS['middle-pip'].end.how, /Keep your index finger straight/)
  assert.match(MOVEMENTS['ring-dip'].end.how, /Keep your little finger straight/)
  assert.match(MOVEMENTS['index-mp'].start.how, /thumb side toward the camera/)
  assert.match(MOVEMENTS['little-mp'].start.how, /little-finger side toward the camera/)
})

test('the thumb and fingers joints list their movements in the form order', () => {
  assert.deepEqual(JOINTS.find((j) => j.id === 'thumb').movements, ['thumb-mp', 'thumb-ip'])
  const fingers = JOINTS.find((j) => j.id === 'fingers').movements
  assert.equal(fingers.length, 12)
  assert.deepEqual(fingers.slice(0, 4), ['index-mp', 'index-pip', 'index-dip', 'middle-mp'])
})

test('finger checks: the hand sets the distance, and it must be side-on', () => {
  const spec = MOVEMENTS['index-pip']
  const ids = (img) => movementChecks(img, spec, 'right', ASPECT).filter((c) => !c.ok).map((c) => c.id)
  assert.deepEqual(ids(hand({ bends: [0, 40, 0] })), [])
  assert.deepEqual(ids(hand({ size: 0.08 })), ['distance'], 'hand too small in the picture')
  assert.deepEqual(ids(hand({ spread: 0.8 })), ['position-side-on'], 'palm toward the camera')
  assert.deepEqual(ids(hand({ spread: 0.5 })), [], 'a little turned still counts (0.55 limit)')
  // No elbow is needed once the hand is found: the body's points here are all unseen.
  const thumbChecks = movementChecks(hand({ spread: -0.8 }), MOVEMENTS['thumb-mp'], 'right', ASPECT)
  assert.ok(thumbChecks.every((c) => c.ok), JSON.stringify(thumbChecks.filter((c) => !c.ok)))
})

test('finger screens say hand, not arm', () => {
  assert.equal(limbName('left', MOVEMENTS['ring-mp']), 'Left hand')
  assert.equal(limbName('left', MOVEMENTS['elbow-flexion']), 'Left arm')
  assert.equal(switchText(MOVEMENTS['thumb-ip'], 'right').title, 'Now your right hand')
})

test('once found, the hand is followed even when the arm leaves the picture', async () => {
  const { WithHand } = await import('../build-tests/vision/hand/WithHand.js')
  const image = Array.from({ length: 33 }, () => point(0.5, 0.5, 0.9))
  image[13] = point(0.3, 0.8)
  image[15] = point(0.3, 0.5)
  const frames = [{ image, people: 1 }, { image: image.map((p, i) => (i === 13 ? { ...p, visibility: 0.1 } : p)), people: 1 }, null]
  let n = 0
  const body = { track: async () => frames[n++], lockAt() {}, dispose() {} }
  const boxes = []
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
  const noElbow = await tracker.track(video, 33)
  assert.ok(noElbow.image.slice(33).every((p) => p.visibility > 0.5), 'elbow unseen: hand still followed')
  const noBody = await tracker.track(video, 66)
  assert.ok(noBody && noBody.image.slice(33).every((p) => p.visibility > 0.5), 'no person found: hand still followed')
  assert.equal(boxes.length, 3)
})

test('the hand is not looked for without the arm when it was never found', async () => {
  const { WithHand } = await import('../build-tests/vision/hand/WithHand.js')
  const body = { track: async () => null, lockAt() {}, dispose() {} }
  let looked = 0
  const hand = { find: async () => (looked++, null), dispose() {} }
  const tracker = new WithHand(body, hand)
  assert.equal(await tracker.track({ videoWidth: 100, videoHeight: 100 }, 0), null)
  assert.equal(looked, 0)
})

test('close-ups: with no arm in view, a big clear hand in the middle is taken (fingers only)', async () => {
  const { WithHand } = await import('../build-tests/vision/hand/WithHand.js')
  const body = { track: async () => null, lockAt() {}, dispose() {} }
  // Wrist at the bottom, middle knuckle `size` px above it, every point seen.
  const handOf = (size, score = 0.8) => ({ points: Array.from({ length: 21 }, (_, k) => ({ x: 640, y: k === 0 ? 600 : 600 - size, score })), pointScores: true })
  const run = async (found, lookWithoutArm) => {
    const boxes = []
    const tracker = new WithHand(body, { find: async (_v, box) => (boxes.push(box), found), dispose() {} })
    tracker.lookWithoutArm = lookWithoutArm
    return { frame: await tracker.track({ videoWidth: 1280, videoHeight: 720 }, 0), boxes }
  }
  const big = await run(handOf(120), true)
  assert.ok(big.frame.image.slice(33).every((p) => p.visibility > 0.5))
  assert.deepEqual(big.boxes[0], { x1: 280, y1: 0, x2: 1000, y2: 720, score: 1 }, 'looks in the middle square')
  assert.equal((await run(handOf(40), true)).frame, null, 'too small: a far hand or a face')
  assert.equal((await run(handOf(120, 0.2), true)).frame, null, 'not clearly seen')
  assert.equal((await run(handOf(120), false)).boxes.length, 0, 'wrist movements still need the arm')
})
