import assert from 'node:assert/strict'
import { test } from 'node:test'
import { checkLimit, LIMIT_MARGIN, sideGap, suggestedFlag } from '../build-tests/features/records/limitation.js'
import { changeSince, latestPerMovement, romTypesUsed, series, sessionRows } from '../build-tests/features/records/history.js'

const ELBOW = { start: 0, end: 150, source: 'AAOS' }

test('a reading within the margin of the normal end is not flagged', () => {
  assert.equal(LIMIT_MARGIN, 10)
  assert.equal(checkLimit({ start: 0, end: 141 }, ELBOW).status, 'normal')
  assert.equal(checkLimit({ start: 0, end: 140 }, ELBOW).status, 'normal', 'exactly 10° short is still inside')
  assert.equal(checkLimit({ start: 0, end: 155 }, ELBOW).status, 'normal', 'past normal is fine')
})

test('falling short of the normal end by more than the margin is a limitation', () => {
  const r = checkLimit({ start: 0, end: 120 }, ELBOW)
  assert.equal(r.status, 'limited')
  assert.equal(r.endShort, 30)
})

test("not reaching the start is a limitation too (an elbow that can't fully straighten)", () => {
  const r = checkLimit({ start: 25, end: 148 }, ELBOW)
  assert.equal(r.status, 'limited')
  assert.equal(r.startShort, 25)
  assert.equal(checkLimit({ start: -5, end: 148 }, ELBOW).status, 'normal', 'going past straight is not a limitation')
})

test("no normal value, or no end reading, means the app can't tell", () => {
  assert.equal(checkLimit({ start: 0, end: 40 }, null).status, 'unknown')
  assert.equal(checkLimit({ start: 0, end: null }, ELBOW).status, 'unknown')
  assert.equal(checkLimit({ start: 30, end: null }, ELBOW).status, 'limited', 'a clear start shortfall still counts')
  assert.equal(suggestedFlag({ start: 0, end: 40 }, null), null)
  assert.equal(suggestedFlag({ start: 0, end: 100 }, ELBOW), true)
  assert.equal(suggestedFlag({ start: 0, end: 149 }, ELBOW), false)
})

test('left and right are compared on the end reading', () => {
  assert.deepEqual(sideGap({ start: 0, end: 145 }, { start: 0, end: 120 }), { gap: -25, notable: true })
  assert.deepEqual(sideGap({ start: 0, end: 145 }, { start: 0, end: 140 }), { gap: -5, notable: false })
  assert.equal(sideGap(null, { start: 0, end: 140 }), null)
})

let n = 0
const m = (movement, side, end, takenAt, romType = 'AROM') => ({
  id: `m${++n}`,
  movement,
  side,
  start: 0,
  end,
  takenAt,
  romType,
})

const HISTORY = [
  m('elbow-flexion', 'right', 100, '2026-11-01'),
  m('elbow-flexion', 'left', 148, '2026-11-01'),
  m('elbow-flexion', 'right', 118, '2026-11-15'),
  m('elbow-flexion', 'right', 131, '2026-12-01'),
  m('shoulder-flexion', 'left', 120, '2026-11-20', 'PROM'),
  m('shoulder-flexion', 'left', null, '2026-11-25', 'PROM'),
]

test('the overview has the latest reading per movement and side, with the one before', () => {
  const rows = latestPerMovement(HISTORY)
  assert.deepEqual(rows.map((r) => `${r.movement}/${r.romType}`), ['shoulder-flexion/PROM', 'elbow-flexion/AROM'], 'recording form order')
  const elbow = rows[1]
  assert.equal(elbow.right.latest.end, 131)
  assert.equal(elbow.right.previous.end, 118)
  assert.equal(changeSince(elbow.right), 13)
  assert.equal(changeSince(elbow.left), null, 'only one reading')
  assert.equal(rows[0].left.latest.end, 120, 'a reading without an end value is left out')
  assert.equal(rows[0].right, null)
  assert.deepEqual(latestPerMovement(HISTORY, 'AROM').map((r) => r.movement), ['elbow-flexion'])
})

test('a series is one movement, ROM type and side, oldest first', () => {
  assert.deepEqual(series(HISTORY, 'elbow-flexion', 'AROM', 'right').map((p) => p.end), [100, 118, 131])
  assert.deepEqual(romTypesUsed(HISTORY), ['AROM', 'PROM'])
})

test("a session's readings become one row per movement with both sides", () => {
  const rows = sessionRows(HISTORY.slice(0, 2))
  assert.equal(rows.length, 1)
  assert.equal(rows[0].left.end, 148)
  assert.equal(rows[0].right.end, 100)
})

test('a start tolerance on the normal range: adduction/abduction starts up to 15° are not limited', () => {
  const ABDUCTION = { start: 0, end: 180, source: 'AAOS', startTolerance: 15 }
  assert.equal(checkLimit({ start: 12, end: 175 }, ABDUCTION).status, 'normal')
  assert.equal(checkLimit({ start: -8, end: 175 }, ABDUCTION).status, 'normal')
  assert.equal(checkLimit({ start: 16, end: 175 }, ABDUCTION).status, 'limited')
  // Without one, the usual 10° margin still applies (older records).
  assert.equal(checkLimit({ start: 12, end: 175 }, { start: 0, end: 180, source: 'AAOS' }).status, 'limited')
})
