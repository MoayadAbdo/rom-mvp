import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FacingMemory, SWITCH_FRAMES } from '../build-tests/features/body/facingMemory.js'

test('keeps the last facing while the nose cannot be told', () => {
  const m = new FacingMemory()
  assert.equal(m.update(null), null, 'nothing known yet')
  assert.equal(m.update(1), 1)
  assert.equal(m.update(null), 1)
  assert.equal(m.update(null), 1)
})

test('changes only after the other facing is seen several frames in a row', () => {
  const m = new FacingMemory()
  m.update(1)
  for (let i = 1; i < SWITCH_FRAMES; i++) assert.equal(m.update(-1), 1, `frame ${i}`)
  assert.equal(m.update(-1), -1)
  // One stray frame the other way doesn't flip it back.
  assert.equal(m.update(1), -1)
  assert.equal(m.update(-1), -1)
})

test('reset forgets the facing', () => {
  const m = new FacingMemory()
  m.update(-1)
  m.reset()
  assert.equal(m.update(null), null)
})
