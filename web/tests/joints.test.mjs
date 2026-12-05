import assert from 'node:assert/strict'
import { test } from 'node:test'
import { initialMovement, MOVEMENT_ORDER } from '../build-tests/features/movements/catalog.js'
import { JOINTS, jointFromAddress } from '../build-tests/features/movements/joints.js'

test('every movement in the app belongs to exactly one joint', () => {
  const listed = JOINTS.flatMap((j) => j.movements)
  assert.deepEqual([...listed].sort(), [...MOVEMENT_ORDER].sort())
  assert.equal(new Set(listed).size, listed.length)
})

test('joints with nothing offered yet are listed as coming soon', async () => {
  const { available } = await import('../build-tests/features/movements/joints.js')
  const soon = (search) => JOINTS.filter((j) => !available(j, search)).map((j) => j.id)
  assert.deepEqual(soon(''), ['forearm', 'thumb', 'fingers', 'hand'])
  assert.deepEqual(soon('?dev=1'), [], 'forearm, thumb, fingers and the hand test are built, still in development')
  assert.equal(jointFromAddress('?joint=hand'), null)
  assert.equal(jointFromAddress('?joint=hand&dev=1').screen, 'hand-test')
})

test('the address picks the screen: home, a joint, or an older movement link', () => {
  assert.equal(jointFromAddress(''), null)
  assert.equal(jointFromAddress('?joint=wrist').id, 'wrist')
  assert.equal(jointFromAddress('?joint=forearm'), null, 'coming soon opens home')
  assert.equal(jointFromAddress('?joint=thumb'), null, 'still in development')
  assert.equal(jointFromAddress('?joint=thumb&dev=1').id, 'thumb')
  assert.equal(jointFromAddress('?movement=ring-pip&dev=1').id, 'fingers')
  assert.equal(jointFromAddress('?movement=shoulder-abduction').id, 'shoulder')
})

test('each joint starts on its own first movement unless the address names one of its own', () => {
  const wrist = JOINTS.find((j) => j.id === 'wrist').movements
  assert.equal(initialMovement('', wrist), 'wrist-flexion')
  assert.equal(initialMovement('?movement=wrist-radial-deviation', wrist), 'wrist-radial-deviation')
  assert.equal(initialMovement('?movement=elbow-flexion', wrist), 'wrist-flexion')
})

test('all four wrist movements are offered; forearm, thumb and fingers only with ?dev=1', async () => {
  const { offered } = await import('../build-tests/features/movements/joints.js')
  const joint = (id) => JOINTS.find((j) => j.id === id)
  assert.deepEqual(offered(joint('wrist'), ''), ['wrist-flexion', 'wrist-extension', 'wrist-ulnar-deviation', 'wrist-radial-deviation'])
  for (const id of ['forearm', 'thumb', 'fingers']) {
    assert.equal(offered(joint(id), '').length, 0, id)
    assert.ok(offered(joint(id), '?dev=1').length > 0, id)
  }
})
