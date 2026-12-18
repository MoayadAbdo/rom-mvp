import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mediapipeHand } from '../build-tests/vision/hand/mediapipeHand.js'
import { WithHand } from '../build-tests/vision/hand/WithHand.js'

const landmarks = (n = 21) => Array.from({ length: n }, (_, k) => ({ x: 0.25 + k / 64, y: 0.5 - k / 64, z: -k / 32 }))
const world = (n = 21) => Array.from({ length: n }, (_, k) => ({ x: k / 1024, y: -k / 512, z: k / 256 }))

test('MediaPipe: the handedness score is the hand identity, never a point score', () => {
  const hand = mediapipeHand(landmarks(), { categoryName: 'Left', score: 0.62 }, world(), 1000, 500)
  assert.deepEqual(hand.identity, { side: 'left', score: 0.62 })
  assert.equal(hand.pointScores, false, 'the hand model gives no score per point')
  assert.ok(hand.points.every((p) => p.score === 1), 'points are "placed", not 0.62 sure')
  assert.deepEqual(hand.points[16], { x: 500, y: 125, score: 1 }, 'picture points in pixels')
})

test('MediaPipe: world points stay in metres, apart from the picture points', () => {
  const hand = mediapipeHand(landmarks(), { categoryName: 'Right', score: 0.9 }, world(), 1000, 500)
  assert.deepEqual(hand.world[8], { x: 8 / 1024, y: -8 / 512, z: 8 / 256 })
  assert.equal(hand.identity.side, 'right')
  assert.ok(!('z' in hand.points[3]), 'no depth in the picture points')
})

test('MediaPipe: no handedness, an unknown label or a short world list leaves those facts out', () => {
  assert.equal(mediapipeHand(landmarks(), undefined, world(), 10, 10).identity, undefined)
  assert.equal(mediapipeHand(landmarks(), { categoryName: 'Both', score: 0.9 }, world(), 10, 10).identity, undefined)
  assert.equal(mediapipeHand(landmarks(), undefined, world(5), 10, 10).world, undefined)
})

test('MediaPipe: a presence per point is used only when the model gives one for every point', () => {
  const all = landmarks().map((p, k) => ({ ...p, presence: k === 4 ? 0.2 : 0.9 }))
  const hand = mediapipeHand(all, undefined, undefined, 10, 10)
  assert.equal(hand.pointScores, true)
  assert.equal(hand.points[4].score, 0.2)
  const some = landmarks().map((p, k) => (k === 4 ? { ...p, presence: 0.2 } : p))
  assert.equal(mediapipeHand(some, undefined, undefined, 10, 10).pointScores, false)
})

const closeUp = (facts = {}) => ({
  points: Array.from({ length: 21 }, (_, k) => ({ x: 640 + 3 * k, y: k === 0 ? 600 : 480 - 4 * k, score: 1 })),
  pointScores: false,
  ...facts,
})
const noBody = { track: async () => null, lockAt() {}, dispose() {} }

test('the measured hand\'s identity and world points come with the frame, apart from the picture points', async () => {
  const facts = { identity: { side: 'right', score: 0.55 }, world: world() }
  const tracker = new WithHand(noBody, { find: async () => closeUp(facts), dispose() {} })
  tracker.lookWithoutArm = true
  const frame = await tracker.track({ videoWidth: 1280, videoHeight: 720 }, 0)
  assert.deepEqual(frame.hand, { pointScores: false, ...facts })
  assert.ok(frame.image.slice(33).every((p) => p.z === 0), 'picture points stay flat: z is not depth')
  assert.ok(frame.image.slice(33).every((p) => p.visibility === 1), 'a placed point counts as seen, whatever the identity score')
})

test('no hand kept, no hand facts', async () => {
  const far = { points: closeUp().points.map((p, k) => ({ ...p, y: k === 0 ? 600 : 590 })), pointScores: false, identity: { side: 'left', score: 0.99 } }
  const tracker = new WithHand(noBody, { find: async () => far, dispose() {} })
  tracker.lookWithoutArm = true
  const frame = await tracker.track({ videoWidth: 1280, videoHeight: 720 }, 0)
  assert.equal(frame, null)
})
