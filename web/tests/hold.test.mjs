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

test('zone hold: does not end while the reading still rises; ends once still; a wobbling one ends within 3 s extra', () => {
  const h = new ZoneHold(3000, 500)
  let r
  for (let i = 0; i <= 3 * FPS; i++) r = h.update(60 + i, at(i), 'max') // rising 30°/s through the hold
  assert.equal(r.held, null, 'still rising at 3 s')
  let held = null
  for (let i = 3 * FPS + 1; i <= 5 * FPS && held === null; i++) held = h.update(150, at(i), 'max').held
  assert.ok(held !== null && held >= 148, `ends once still: ${held}`)
  const w = new ZoneHold(3000, 500)
  let end = null
  for (let i = 0; i <= 8 * FPS && end === null; i++) {
    const out = w.update(120 + (Math.floor(i / 15) % 2) * 12, at(i), 'max') // jumps 12° every half second
    if (out.held !== null) end = i / FPS
  }
  assert.ok(end !== null && end <= 6.1, `a wobbling reading still ends: ${end}`)
})

test('rest zero: the resting reading becomes 0°, fading to no change at 90°', async () => {
  const { fromRest } = await import('../build-tests/features/rom/restZero.js')
  assert.equal(fromRest(8, 8), 0)
  assert.equal(fromRest(90, 8), 90)
  assert.equal(fromRest(150, 8), 150)
  assert.ok(Math.abs(fromRest(49, 8) - 45) < 0.1, 'half way: about 4° less')
  assert.equal(fromRest(4, 8), 0, 'never below 0')
  assert.equal(fromRest(40, null), 40)
  assert.equal(fromRest(40, 25), 40, 'not a resting lean')
})

test('zone hold: a pause stops the clock and keeps the progress; the stopped time does not count', () => {
  const h = new ZoneHold(1000, 500)
  h.update(0, 0, 'nearZero')
  assert.equal(h.update(0, 400, 'nearZero').progress, 0.4)
  assert.equal(h.pause(500).progress, 0.5)
  assert.equal(h.pause(1500).progress, 0.5, 'still 0.5 a second later')
  assert.equal(h.update(0, 1600, 'nearZero').progress, 0.5)
  assert.ok(Math.abs(h.update(0, 2000, 'nearZero').progress - 0.9) < 1e-9, '0.5 s before the pause + 0.4 s after')
  assert.equal(h.update(0, 2100, 'nearZero').held, 0, 'done after 1 s of counted time')
})

test('zone hold: a pause before the hold starts stays at 0, and reset clears a pause', () => {
  const h = new ZoneHold(1000, 500)
  assert.equal(h.pause(100).progress, 0)
  h.update(0, 200, 'nearZero')
  h.pause(500)
  h.reset()
  h.update(0, 900, 'nearZero')
  assert.equal(h.update(0, 1400, 'nearZero').progress, 0.5)
})
