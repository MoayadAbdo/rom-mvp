import assert from 'node:assert/strict'
import { test } from 'node:test'
import { QualityVote } from '../build-tests/features/rom/QualityVote.js'
import { bestSustained, ZoneHold } from '../build-tests/features/rom/ZoneHold.js'

const FPS = 30
const at = (i) => (i * 1000) / FPS

test('quality vote: one bad frame does not count, three of five do', () => {
  const v = new QualityVote()
  ;[true, true, true, true].forEach((ok) => v.update(ok))
  assert.equal(v.update(false), true)
  assert.equal(v.update(false), true)
  assert.equal(v.update(false), false)
})

test('zone hold: wobble of ±6° inside the zone does not restart it', () => {
  const h = new ZoneHold(3000, 500)
  let r
  for (let i = 0; i <= 3 * FPS; i++) r = h.update(130 + 6 * Math.sin(i / 2), at(i), 'max')
  assert.equal(r.progress, 1)
  assert.ok(r.held > 128 && r.held < 137, `${r.held}`)
})

test('zone hold: leaving the zone restarts it', () => {
  const h = new ZoneHold(3000, 500)
  for (let i = 0; i < 2 * FPS; i++) h.update(130, at(i), 'max')
  assert.equal(h.update(null, at(60), 'max').progress, 0)
})

test('best sustained: a brief spike does not win, a reached limit held 0.5 s does', () => {
  const samples = []
  for (let i = 0; i < 90; i++) {
    const creep = Math.min(140, 110 + i) // creeps up to 140° and stays
    samples.push({ t: at(i), angle: i === 20 ? 175 : creep })
  }
  assert.equal(bestSustained(samples, 500, 'max'), 140)
  assert.equal(bestSustained(samples.map((s) => ({ ...s, angle: 200 - s.angle })), 500, 'nearZero'), 60)
})
