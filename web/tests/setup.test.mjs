import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cameraTilt, meanBrightness, setupIssues } from '../build-tests/features/setup/setupChecks.js'

test('camera tilt: upright phone is 0°, flat on a table is 90°', () => {
  assert.equal(Math.round(cameraTilt({ x: 0, y: -9.8, z: 0 })), 0)
  assert.equal(Math.round(cameraTilt({ x: -9.8, y: 0, z: 0 })), 0)
  assert.equal(Math.round(cameraTilt({ x: 0, y: 0, z: -9.8 })), 90)
  assert.equal(Math.round(cameraTilt({ x: 0, y: -9.8 * Math.cos(0.35), z: 9.8 * Math.sin(0.35) })), 20)
})

test('camera tilt: no reading without gravity data', () => {
  assert.equal(cameraTilt({ x: 0, y: 0, z: 0 }), null)
})

test('brightness of black, white and grey', () => {
  const px = (v) => new Uint8ClampedArray([v, v, v, 255, v, v, v, 255])
  assert.equal(Math.round(meanBrightness(px(0))), 0)
  assert.equal(Math.round(meanBrightness(px(255))), 255)
  assert.equal(Math.round(meanBrightness(px(128))), 128)
})

test('setup issues only when needed', () => {
  assert.deepEqual(setupIssues(null, null), [])
  assert.deepEqual(setupIssues(5, 120), [])
  assert.equal(setupIssues(25, 120).length, 1)
  assert.deepEqual(setupIssues(5, 20), ['Too dark: add light'])
})
