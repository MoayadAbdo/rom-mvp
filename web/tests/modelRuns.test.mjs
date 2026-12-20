import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ModelSlot } from '../build-tests/vision/ModelSlot.js'
import { modelRuns, RunQueue } from '../build-tests/vision/RunQueue.js'

const wait = (ms) => new Promise((r) => setTimeout(r, ms))

test('model runs never overlap: the second loop waits for the first', async () => {
  const queue = new RunQueue()
  const log = []
  const run = (name, ms) =>
    queue.run(async () => {
      log.push(`${name} start`)
      await wait(ms)
      log.push(`${name} end`)
      return name
    })
  const results = await Promise.all([run('old screen', 20), run('next screen', 1)])
  assert.deepEqual(results, ['old screen', 'next screen'])
  assert.deepEqual(log, ['old screen start', 'old screen end', 'next screen start', 'next screen end'])
})

test('a failed run reaches its caller and the next run still goes', async () => {
  const queue = new RunQueue()
  const failed = queue.run(async () => {
    throw new Error('Session already started')
  })
  const next = queue.run(() => 'next')
  await assert.rejects(failed, /Session already started/)
  assert.equal(await next, 'next')
})

test('a model swapped out is closed only after the run still using it', async () => {
  const slot = new ModelSlot()
  const log = []
  const model = (name) => async () => ({ name, dispose: () => log.push(`${name} closed`) })
  await slot.get('rtm', model('rtm'))
  const running = modelRuns.run(async () => {
    await wait(20)
    log.push('last run ends')
  })
  await slot.get('mp', model('mp'))
  await running
  await wait(0)
  assert.deepEqual(log, ['last run ends', 'rtm closed'])
})
