import assert from 'node:assert/strict'
import { test } from 'node:test'
import { handModel, secondHandModel } from '../build-tests/vision/hand/handModelSlots.js'

const settle = () => new Promise((r) => setTimeout(r, 0))

test('one hand model in memory: wrist then fingers closes RTMPose, and back closes MediaPipe', async () => {
  const closed = []
  let loads = 0
  const load = (engine) => async () => {
    loads++
    return { hand: {}, finder: {}, dispose: () => closed.push(engine) }
  }
  const wrist = await handModel.get('rtm', load('rtm'))
  assert.equal(await handModel.get('rtm', load('rtm')), wrist, 'the next wrist movement keeps it')
  await handModel.get('mp', load('mp'))
  await settle()
  assert.deepEqual(closed, ['rtm'])
  await handModel.get('rtm', load('rtm'))
  await settle()
  assert.deepEqual(closed, ['rtm', 'mp'])
  assert.equal(loads, 3)
})

test('the side-by-side screen holds both: its second model has its own slot', async () => {
  const closed = []
  const load = (engine) => async () => ({ hand: {}, finder: {}, dispose: () => closed.push(engine) })
  await handModel.get('rtm', load('rtm'))
  await secondHandModel.get('mp', load('mp'))
  await settle()
  assert.deepEqual(closed, [])
})
