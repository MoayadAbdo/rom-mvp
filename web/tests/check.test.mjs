import assert from 'node:assert/strict'
import { test } from 'node:test'
import { agreement, icc21 } from '../build-tests/features/check/agreement.js'

const close = (a, b, tol = 0.01) => assert.ok(Math.abs(a - b) <= tol, `expected ${b}, got ${a}`)

test('ICC(2,1) matches the Shrout & Fleiss (1979) worked example', () => {
  const judges = [
    [9, 2, 5, 8],
    [6, 1, 3, 2],
    [8, 4, 6, 8],
    [7, 1, 2, 6],
    [10, 5, 6, 9],
    [6, 2, 4, 7],
  ]
  close(icc21(judges), 0.29)
})

test('ICC is 1 for identical raters, null without spread or rows', () => {
  close(icc21([[10, 10], [40, 40], [70, 70]]), 1)
  assert.equal(icc21([[10, 10]]), null)
})

test('agreement: bias, error, share within 9°, limits', () => {
  const a = agreement([
    { app: 52, reference: 50 },
    { app: 38, reference: 40 },
    { app: 71, reference: 60 },
  ])
  close(a.bias, (2 - 2 + 11) / 3)
  close(a.meanError, 5)
  close(a.within9, 2 / 3)
  assert.equal(a.worstError, 11)
  assert.ok(a.limits[0] < a.bias && a.limits[1] > a.bias)
})

test('records: per-movement accuracy, end poses, and repeats of the same person', async () => {
  const { accuracyByMovement, toCsv } = await import('../build-tests/features/check/checkRecords.js')
  const rec = (person, pose, app, reference, minute) => ({
    id: `${person}${pose}${minute}`, time: `2026-12-04T10:${String(minute).padStart(2, '0')}:00Z`, person, movement: 'elbow-flexion',
    movementName: 'Elbow flexion–extension', arm: 'left', pose, model: 'rtmpose', app, reference,
  })
  const records = [
    rec('P1', 'end', 140, 138, 1), rec('P1', 'end', 142, 139, 5),
    rec('P2', 'end', 120, 125, 2), rec('P2', 'end', 118, 124, 6),
    rec('P3', 'end', 150, 149, 3), rec('P3', 'end', 151, 150, 7),
    rec('P1', 'start', 3, 0, 8),
  ]
  const [elbow] = accuracyByMovement(records)
  assert.equal(elbow.all.count, 7)
  assert.equal(elbow.end.count, 6)
  assert.equal(elbow.repeats.pairs, 3)
  assert.ok(elbow.repeats.app > 0.9, `repeat ICC ${elbow.repeats.app}`)
  const csv = toCsv(records)
  assert.ok(csv.startsWith('time,person,movement'))
  assert.equal(csv.trim().split('\n').length, 8)
})
