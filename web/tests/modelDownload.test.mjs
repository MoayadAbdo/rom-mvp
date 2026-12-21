import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fetchWithRetries } from '../build-tests/vision/fetchWithRetries.js'
import { STATUS } from '../build-tests/features/measure/trackingStatus.js'

const bytes = new Uint8Array([0, 97, 115, 109]).buffer
const ok = () => Promise.resolve({ ok: true, arrayBuffer: () => Promise.resolve(bytes) })
const down = () => Promise.reject(new TypeError('Failed to fetch'))

test('the engine file: a failed download is asked for again, with a growing wait', async () => {
  const calls = []
  const waits = []
  const answers = [down, () => Promise.resolve({ ok: false, status: 503 }), ok]
  const got = await fetchWithRetries('/ort.wasm', { tries: 4, waitMs: 500 }, (u) => (calls.push(u), answers[calls.length - 1]()), async (ms) => void waits.push(ms))
  assert.equal(got, bytes)
  assert.equal(calls.length, 3)
  assert.deepEqual(waits, [500, 1000])
})

test('the engine file: after the last try the failure is thrown, and asking again starts over', async () => {
  let calls = 0
  const get = () => (calls++, down())
  await assert.rejects(fetchWithRetries('/ort.wasm', { tries: 3, waitMs: 1 }, get, async () => {}), /Failed to fetch/)
  assert.equal(calls, 3)
  assert.equal(await fetchWithRetries('/ort.wasm', { tries: 3, waitMs: 1 }, ok, async () => {}), bytes, 'Try again: a new fetch')
})

test('the load failure says what to do', () => {
  assert.equal(STATUS.trackerError, 'Couldn’t load. Check the connection, then press Try again.')
})
