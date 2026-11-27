import assert from 'node:assert/strict'
import { test } from 'node:test'
import { flexionAngle, interiorAngle } from '../build-tests/geometry/angle.js'

const p = (x, y, z = 0) => ({ x, y, z })
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} ≠ ${expected}`)

test('straight arm is 0° flexion', () => close(flexionAngle(p(0, 0), p(1, 0), p(2, 0)), 0))

test('right angle is 90°', () => close(flexionAngle(p(0, 0), p(1, 0), p(1, 1)), 90))

test('45° bend', () => close(flexionAngle(p(0, 0), p(1, 0), p(2, 1)), 45))

test('works in 3D', () => close(flexionAngle(p(0, 0, 0), p(0, 0, 1), p(0, 1, 1)), 90))

test('same angle after moving, turning and resizing the picture', () => {
  const turn = (q, a) => p(q.x * Math.cos(a) - q.y * Math.sin(a), q.x * Math.sin(a) + q.y * Math.cos(a))
  const move = (q) => p(3 * turn(q, 0.7).x + 5, 3 * turn(q, 0.7).y - 2)
  const [a, b, c] = [p(0, 0), p(1, 0), p(2, 1)]
  close(flexionAngle(move(a), move(b), move(c)), 45)
})

test('two points on top of each other give NaN, not a fake number', () => {
  assert.ok(Number.isNaN(interiorAngle(p(1, 1), p(1, 1), p(2, 2))))
})
