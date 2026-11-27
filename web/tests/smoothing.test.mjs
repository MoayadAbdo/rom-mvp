import assert from 'node:assert/strict'
import { test } from 'node:test'
import { AngleSmoother } from '../build-tests/smoothing/AngleSmoother.js'
import { OneEuroFilter } from '../build-tests/smoothing/OneEuroFilter.js'
import { RollingWindow } from '../build-tests/smoothing/RollingWindow.js'

const options = (o = {}) => ({ medianFrames: 5, holdFrames: 15, minSamples: 1, minCutoff: 0.5, beta: 0.05, ...o })
const frame = (i) => (i * 1000) / 30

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

test('one euro: a steady value stays put', () => {
  const f = new OneEuroFilter()
  let out = 0
  for (let i = 0; i < 30; i++) out = f.update(90, frame(i))
  assert.equal(out, 90)
})

test('one euro: follows a step within half a second', () => {
  const f = new OneEuroFilter(0.5, 0.05)
  for (let i = 0; i < 30; i++) f.update(0, frame(i))
  let out = 0
  for (let i = 30; i < 45; i++) out = f.update(100, frame(i))
  assert.ok(out > 90, `only reached ${out}`)
})

test('hides the first unsettled frames', () => {
  const s = new AngleSmoother(options({ minSamples: 5 }))
  for (let i = 0; i < 4; i++) assert.equal(s.update(80, frame(i)), null)
  assert.equal(s.update(80, frame(4)), 80)
})

test('a single bad frame barely moves the number', () => {
  const s = new AngleSmoother(options())
  for (let i = 0; i < 20; i++) s.update(90, frame(i))
  const out = s.update(160, frame(20))
  assert.ok(Math.abs(out - 90) < 1, `moved to ${out}`)
})

test('a short dropout keeps the last value', () => {
  const s = new AngleSmoother(options({ holdFrames: 3 }))
  s.update(90, frame(0))
  for (let i = 1; i <= 3; i++) assert.equal(s.update(null, frame(i)), 90)
})

test('a long dropout blanks the number and starts fresh', () => {
  const s = new AngleSmoother(options({ holdFrames: 2 }))
  s.update(90, frame(0))
  s.update(null, frame(1))
  s.update(null, frame(2))
  assert.equal(s.update(null, frame(3)), null)
  assert.equal(s.update(30, frame(4)), 30)
})
