import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Speaker } from '../build-tests/features/voice/Speaker.js'

function fake() {
  const said = []
  return { said, output: { speak: (t) => said.push(t), cancel: () => said.push('<cancel>') } }
}

test('says each instruction', () => {
  const f = fake()
  const s = new Speaker(f.output, () => 0)
  s.say('Straighten your arm')
  s.say('Bend your elbow', { interrupt: true })
  assert.deepEqual(f.said, ['Straighten your arm', '<cancel>', 'Bend your elbow'])
})

test('a warning is not repeated within its gap', () => {
  const f = fake()
  let now = 0
  const s = new Speaker(f.output, () => now)
  s.say('Move closer', { minGapMs: 6000 })
  now = 3000
  s.say('Move closer', { minGapMs: 6000 })
  now = 7000
  s.say('Move closer', { minGapMs: 6000 })
  assert.deepEqual(f.said, ['Move closer', 'Move closer'])
})

test('muted says nothing; no voice available is fine', () => {
  const f = fake()
  const s = new Speaker(f.output)
  s.muted = true
  s.say('Hello')
  new Speaker(null).say('Hello')
  assert.deepEqual(f.said, [])
})
