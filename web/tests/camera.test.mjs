import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cameraConstraints, isIpad, startZoom, zoomRange } from '../build-tests/features/camera/cameraSettings.js'

test('asks for the whole camera picture, no cropping, the chosen camera or the front/back one', () => {
  const front = cameraConstraints('user', null).video
  assert.equal(front.facingMode, 'user')
  assert.deepEqual(front.resizeMode, { ideal: 'none' })
  assert.deepEqual(front.width, { ideal: 1280 })
  const chosen = cameraConstraints('user', 'cam-2').video
  assert.deepEqual(chosen.deviceId, { exact: 'cam-2' })
  assert.equal(chosen.facingMode, undefined)
})

test('zoom: starts at the widest view, or the saved zoom; none when the device does not allow it', () => {
  const range = zoomRange({ zoom: { min: 1, max: 5, step: 0.1 } })
  assert.deepEqual(range, { min: 1, max: 5, step: 0.1 })
  assert.equal(startZoom(range, null), 1, 'widest')
  assert.equal(startZoom(range, 2.5), 2.5, 'saved')
  assert.equal(startZoom(range, 9), 1, 'saved out of range: widest')
  assert.equal(zoomRange({}), null)
  assert.equal(zoomRange(undefined), null)
  assert.equal(zoomRange({ zoom: { min: 1, max: 1 } }), null, 'one fixed zoom: no slider')
})

test('the Center Stage tip shows on iPads only (new iPads say they are Macs, with touch)', () => {
  assert.equal(isIpad('Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)', 'iPad', 5), true)
  assert.equal(isIpad('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 'MacIntel', 5), true)
  assert.equal(isIpad('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 'MacIntel', 0), false)
  assert.equal(isIpad('Mozilla/5.0 (Linux; Android 14; SM-X710)', 'Linux armv8l', 10), false)
})
