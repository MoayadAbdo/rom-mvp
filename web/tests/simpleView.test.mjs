import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildSheet } from '../build-tests/features/records/patientSheet.js'
import { chartMovement, chartRow, lastVisitSummary, simpleRows } from '../build-tests/features/records/simpleView.js'

const NORMAL = { 'elbow-flexion': { start: 0, end: 150, source: 'AAOS' }, 'wrist-flexion': { start: 0, end: 80, source: 'AAOS' }, 'wrist-extension': { start: 0, end: 70, source: 'AAOS' } }
let n = 0
function m(movement, side, day, start, end) {
  const normal = NORMAL[movement]
  return {
    id: `m${++n}`, ownerId: 't', patientId: 'p', sessionId: `s-${day}`, takenAt: new Date(`${day}T12:00:00`).toISOString(), romType: 'AROM',
    movement, side, start, end, normal, limited: normal.end - end > 10, limitSetBy: 'app', note: '', method: { model: 'test' },
  }
}

const readings = () => [
  m('elbow-flexion', 'right', '2026-11-06', 15, 111),
  m('elbow-flexion', 'right', '2026-12-01', 8, 131),
  m('wrist-flexion', 'right', '2026-11-06', 0, 38),
  m('wrist-flexion', 'right', '2026-12-01', 0, 52),
  m('wrist-extension', 'right', '2026-12-01', 0, 66),
]

test('a simple row shows the newest reading and the change since the visit before', () => {
  const sheet = buildSheet(readings(), 'AROM', 'right')
  const wrist = simpleRows(sheet.groups.find((g) => g.joint === 'wrist'))
  const flexion = wrist.find((r) => r.movement === 'wrist-flexion')
  assert.equal(flexion.latest.end, 52)
  assert.equal(flexion.change, 14)
  assert.equal(flexion.status, 'limited')
  const extension = wrist.find((r) => r.movement === 'wrist-extension')
  assert.equal(extension.change, null, 'a first visit has no change')
  assert.equal(extension.status, 'normal')
})

test('the summary counts limited movements and those better than at the last visit', () => {
  const s = lastVisitSummary(buildSheet(readings(), 'AROM', 'right'))
  assert.deepEqual(s, { limited: 2, measured: 3, compared: 2, better: 2 })
})

test('a movement that lost range is not counted as better', () => {
  const lost = [...readings(), m('wrist-flexion', 'right', '2026-12-09', 0, 49)]
  const s = lastVisitSummary(buildSheet(lost, 'AROM', 'right'))
  assert.equal(s.compared, 2)
  assert.equal(s.better, 1)
})

test('the chart starts on the limited movement furthest from normal', () => {
  const sheet = buildSheet(readings(), 'AROM', 'right')
  // Wrist flexion is 28° short of normal; elbow flexion 19°; wrist extension isn't limited.
  assert.equal(chartMovement(sheet), 'wrist-flexion')
  assert.equal(chartMovement(sheet, 'elbow'), 'elbow-flexion')
  assert.equal(chartRow(sheet, 'wrist-extension').movement, 'wrist-extension')
})

test('with nothing measured there is no chart', () => {
  const sheet = buildSheet([], 'AROM', 'right')
  assert.equal(chartMovement(sheet), null)
  assert.equal(chartRow(sheet, 'wrist-flexion'), null)
})
