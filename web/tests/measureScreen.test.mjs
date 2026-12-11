import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ARM_CHOICES, nowLine, sidesWords } from '../build-tests/features/measure/armsLine.js'
import { STATUS, startBlocker, trackingStatus } from '../build-tests/features/measure/trackingStatus.js'
import { pendingRemoval } from '../build-tests/features/records/pendingRemoval.js'

const ready = { cameraError: null, cameraOn: true, trackerError: null, trackerReady: true, progress: 1, fix: null, checked: true }

test('the status line says one plain thing, in order of what comes first', () => {
  assert.equal(trackingStatus({ ...ready, cameraOn: false }).text, STATUS.starting)
  assert.equal(trackingStatus({ ...ready, trackerReady: false, progress: 0.25 }).text, 'Getting ready… 25%')
  assert.equal(trackingStatus({ ...ready, checked: false }).text, 'Step into view of the camera')
  assert.equal(trackingStatus({ ...ready, fix: 'Move closer' }).text, 'Move closer')
  assert.deepEqual(trackingStatus(ready), { text: 'Tracking well', tone: 'good' })
  assert.equal(trackingStatus({ ...ready, cameraError: 'denied', cameraOn: false }).tone, 'error')
})

test('Start waits for the camera and the tracker, with a reason', () => {
  assert.equal(startBlocker({ ...ready, cameraOn: false }), 'Waiting for the camera to start.')
  assert.equal(startBlocker({ ...ready, trackerReady: false }), 'Getting ready, a few seconds.')
  assert.equal(startBlocker(ready), null)
})

test('the now line follows the visit order and drops arms already done', () => {
  assert.equal(nowLine(ARM_CHOICES.both, null, 'arm'), 'Now: left arm, then right')
  assert.equal(nowLine(['left', 'right'], 'right', 'arm'), 'Now: right arm')
  assert.equal(nowLine(['right'], null, 'hand'), 'Now: right hand')
  assert.equal(sidesWords(['right', 'left']), 'Both sides, right first')
  assert.equal(sidesWords(['left']), 'Left side')
})

function fakeTimers() {
  const due = new Map()
  let n = 0
  return { set: (run) => (due.set(++n, run), n), clear: (h) => due.delete(h), fire: () => [...due.values()].forEach((run) => run()), size: () => due.size }
}

test('a removal waits, can be undone, and runs when the time is up', async () => {
  const removed = []
  const t = fakeTimers()
  const p = pendingRemoval(async (id) => void removed.push(id), () => {}, t)
  await p.schedule('rana')
  assert.equal(p.waiting(), 'rana')
  assert.equal(p.undo(), 'rana')
  assert.deepEqual(removed, [])
  assert.equal(t.size(), 0)
  await p.schedule('omar')
  t.fire()
  await new Promise((r) => setImmediate(r))
  assert.deepEqual(removed, ['omar'])
})

test('leaving the page, or removing a second patient, deletes the waiting one at once', async () => {
  const removed = []
  const p = pendingRemoval(async (id) => void removed.push(id), () => {}, fakeTimers())
  await p.schedule('rana')
  await p.schedule('huda')
  assert.deepEqual(removed, ['rana'])
  await p.flush()
  assert.deepEqual(removed, ['rana', 'huda'])
  assert.equal(p.undo(), null)
})
