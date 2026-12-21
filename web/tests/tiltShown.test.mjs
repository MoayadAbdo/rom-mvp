import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cameraTilt, MAX_TILT_DEG } from '../build-tests/features/setup/setupChecks.js'
import { sameTiltShown } from '../build-tests/features/setup/tiltShown.js'

test('a tilt reading re-renders only when the camera check would show something else', () => {
  assert.equal(MAX_TILT_DEG, 10)
  assert.ok(sameTiltShown(null, null))
  assert.ok(!sameTiltShown(null, 3), 'the first reading adds the check')
  assert.ok(!sameTiltShown(3, null), 'losing the reading takes it away')
  assert.ok(sameTiltShown(1.7, 9.9), 'upright either way: nothing shown changes')
  assert.ok(sameTiltShown(10, 10), 'the limit itself is upright')
  assert.ok(!sameTiltShown(9.9, 10.1), 'crossing the limit')
  assert.ok(sameTiltShown(12.2, 12.4), 'both say "tipped 12°"')
  assert.ok(!sameTiltShown(12.4, 12.6), '12° then 13°')
})

test('a phone standing still (60 readings a second) re-renders once, not 60 times a second', () => {
  let shown = null
  let renders = 0
  for (let i = 0; i < 600; i++) {
    const next = cameraTilt({ x: 0.05 * Math.random(), y: 9.79 + 0.05 * Math.random(), z: 0.3 + 0.05 * Math.random() })
    if (sameTiltShown(shown, next)) continue
    shown = next
    renders++
  }
  assert.equal(renders, 1)
})
