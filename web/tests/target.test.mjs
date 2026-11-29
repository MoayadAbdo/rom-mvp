import assert from 'node:assert/strict'
import { test } from 'node:test'
import { overlap, prominence, TargetLock } from '../build-tests/features/body/TargetLock.js'

const box = (x1, y1, x2, y2) => ({ x1, y1, x2, y2 })
const patient = box(0.35, 0.1, 0.65, 0.95)
const background = box(0.75, 0.3, 0.85, 0.6)

test('overlap: same box 1, apart 0', () => {
  assert.equal(overlap(patient, patient), 1)
  assert.equal(overlap(patient, box(0.9, 0.9, 1, 1)), 0)
})

test('prominence prefers the big central person', () => {
  assert.ok(prominence(patient) > prominence(background))
})

test('first pick is the patient, not the person in the back', () => {
  const lock = new TargetLock()
  assert.equal(lock.choose([background, patient]), 1)
})

test('keeps following the patient when a bigger person walks in front', () => {
  const lock = new TargetLock()
  lock.choose([patient])
  const walker = box(0.0, 0.0, 0.5, 1.0)
  const movedPatient = box(0.37, 0.1, 0.67, 0.95)
  assert.equal(lock.choose([walker, movedPatient]), 1)
})

test('a briefly hidden patient is waited for, not swapped for someone else', () => {
  const lock = new TargetLock(0.3, 3)
  lock.choose([patient, background])
  assert.equal(lock.choose([background]), -1)
  assert.equal(lock.choose([background]), -1)
  assert.equal(lock.choose([patient, background]), 0)
})

test('after the patience runs out, it picks again', () => {
  const lock = new TargetLock(0.3, 2)
  lock.choose([patient])
  lock.choose([background])
  lock.choose([background])
  assert.equal(lock.choose([background]), 0)
})

test('a tap picks the person under it, even the smaller one', () => {
  const lock = new TargetLock()
  lock.choose([patient, background])
  lock.lockAt(0.8, 0.45)
  assert.equal(lock.choose([patient, background]), 1)
  // and it stays on them
  assert.equal(lock.choose([patient, background]), 1)
})

test('a tap on empty space changes nothing', () => {
  const lock = new TargetLock()
  lock.choose([patient, background])
  lock.lockAt(0.05, 0.05)
  assert.equal(lock.choose([patient, background]), 0)
})

test('nobody in view', () => assert.equal(new TargetLock().choose([]), -1))
