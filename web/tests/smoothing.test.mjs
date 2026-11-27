import assert from 'node:assert/strict'
import { test } from 'node:test'
import { AngleSmoother } from '../build-tests/smoothing/AngleSmoother.js'
import { RollingWindow } from '../build-tests/smoothing/RollingWindow.js'

test('median ignores a single spike', () => {
  const w = new RollingWindow(5)
  ;[80, 81, 150, 79, 80].forEach((v) => w.push(v))
  assert.equal(w.median(), 80)
})

test('window keeps only the newest values', () => {
  const w = new RollingWindow(3)
  ;[1, 2, 3, 10, 11, 12].forEach((v) => w.push(v))
  assert.equal(w.median(), 11)
})

test('empty window and NaN input give NaN', () => {
  const w = new RollingWindow(3)
  w.push(NaN)
  assert.ok(Number.isNaN(w.median()))
})

test('hides the first unsettled frames', () => {
  const s = new AngleSmoother(15, 15, 5)
  assert.equal(s.update(60), null)
  ;[80, 80, 80].forEach((v) => assert.equal(s.update(v), null))
  assert.equal(s.update(80), 80)
})

test('a short dropout keeps the last value', () => {
  const s = new AngleSmoother(15, 3, 1)
  s.update(90)
  assert.equal(s.update(null), 90)
  assert.equal(s.update(null), 90)
  assert.equal(s.update(null), 90)
})

test('a long dropout blanks the number and starts fresh', () => {
  const s = new AngleSmoother(15, 2, 1)
  s.update(90)
  s.update(null)
  s.update(null)
  assert.equal(s.update(null), null)
  assert.equal(s.update(30), 30)
})
