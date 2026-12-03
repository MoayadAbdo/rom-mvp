import assert from 'node:assert/strict'
import { test } from 'node:test'
import { initialMovement, MOVEMENT_ORDER } from '../build-tests/features/movements/catalog.js'
import { JOINTS, jointFromAddress } from '../build-tests/features/movements/joints.js'

test('every movement in the app belongs to exactly one joint', () => {
  const listed = JOINTS.flatMap((j) => j.movements)
  assert.deepEqual([...listed].sort(), [...MOVEMENT_ORDER].sort())
  assert.equal(new Set(listed).size, listed.length)
})

test('joints not built yet are listed as coming soon', () => {
  const soon = JOINTS.filter((j) => j.movements.length === 0).map((j) => j.id)
  assert.deepEqual(soon, ['forearm', 'thumb', 'fingers'])
})

test('the address picks the screen: home, a joint, or an older movement link', () => {
  assert.equal(jointFromAddress(''), null)
  assert.equal(jointFromAddress('?joint=wrist').id, 'wrist')
  assert.equal(jointFromAddress('?joint=thumb'), null, 'coming soon opens home')
  assert.equal(jointFromAddress('?movement=shoulder-abduction').id, 'shoulder')
})

test('each joint starts on its own first movement unless the address names one of its own', () => {
  const wrist = JOINTS.find((j) => j.id === 'wrist').movements
  assert.equal(initialMovement('', wrist), 'wrist-flexion')
  assert.equal(initialMovement('?movement=wrist-radial-deviation', wrist), 'wrist-radial-deviation')
  assert.equal(initialMovement('?movement=elbow-flexion', wrist), 'wrist-flexion')
})

test('wrist flexion and extension stay hidden unless ?dev=1', async () => {
  const { offered } = await import('../build-tests/features/movements/joints.js')
  const wrist = JOINTS.find((j) => j.id === 'wrist')
  assert.deepEqual(offered(wrist, ''), ['wrist-ulnar-deviation', 'wrist-radial-deviation'])
  assert.equal(offered(wrist, '?dev=1').length, 4)
  assert.equal(initialMovement('?movement=wrist-flexion', offered(wrist, '')), 'wrist-ulnar-deviation')
})
