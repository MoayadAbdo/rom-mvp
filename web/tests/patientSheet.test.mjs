import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  barScale,
  bodyStatus,
  buildSheet,
  cellOn,
  dayOf,
  groupCount,
  groupVisits,
  keyReference,
  keyRow,
  rangeChange,
  sheetSide,
  sheetSummary,
  shortfall,
  startingRow,
  unmeasuredJoints,
  visitDays,
} from '../build-tests/features/records/patientSheet.js'
import { degreeAxis, progressNumbers, spacedLabels } from '../build-tests/features/records/progress.js'
import { spreadLabels } from '../build-tests/features/records/labelSpread.js'
import { sheetWidth, visitsThatFit, SHEET_COLUMNS } from '../build-tests/features/records/sheetColumns.js'

const NORMAL = {
  'elbow-flexion': { start: 0, end: 150, source: 'AAOS' },
  'wrist-flexion': { start: 0, end: 80, source: 'AAOS' },
  'wrist-extension': { start: 0, end: 70, source: 'AAOS' },
  'forearm-supination': { start: 0, end: 80, source: 'AAOS' },
}
let n = 0
/** A reading at mid-day (so the local day is the same in any time zone a test runs in). */
function m(movement, side, day, start, end, { romType = 'AROM', limited, time = '12:00' } = {}) {
  const normal = NORMAL[movement] ?? null
  const flag = limited ?? (normal && end !== null ? normal.end - end > 10 || start - normal.start > 10 : null)
  return {
    id: `m${++n}`,
    ownerId: 't',
    patientId: 'p',
    sessionId: `s-${day}`,
    takenAt: new Date(`${day}T${time}:00`).toISOString(),
    romType,
    movement,
    side,
    start,
    end,
    normal,
    limited: flag,
    limitSetBy: 'app',
    note: '',
    method: { model: 'test' },
  }
}

/** Rana: right side at four visits, left once. */
const rana = () => [
  m('elbow-flexion', 'right', '2026-10-23', 22, 96),
  m('elbow-flexion', 'left', '2026-10-23', 0, 146),
  m('wrist-flexion', 'right', '2026-10-23', 0, 30),
  m('wrist-flexion', 'left', '2026-10-23', 0, 78),
  m('wrist-extension', 'right', '2026-10-23', 0, 25),
  m('elbow-flexion', 'right', '2026-11-06', 15, 111),
  m('wrist-flexion', 'right', '2026-11-06', 0, 38),
  m('elbow-flexion', 'right', '2026-11-20', 10, 123),
  m('wrist-flexion', 'right', '2026-11-20', 0, 45),
  m('elbow-flexion', 'right', '2026-12-01', 8, 131),
  m('wrist-flexion', 'right', '2026-12-01', 0, 52),
  m('wrist-extension', 'right', '2026-12-01', 0, 48),
]

test('a reading belongs to its local day', () => {
  assert.equal(dayOf(new Date('2026-12-01T12:00:00').toISOString()), '2026-12-01')
})

test('change in range counts the whole arc when both starts were measured, else the end', () => {
  const a = m('elbow-flexion', 'right', '2026-11-20', 10, 123)
  const b = m('elbow-flexion', 'right', '2026-12-01', 8, 131)
  assert.equal(rangeChange(a, b), 10, 'straightening 2° more counts too')
  assert.equal(rangeChange(m('wrist-flexion', 'right', '2026-11-20', null, 45), m('wrist-flexion', 'right', '2026-12-01', 0, 52)), 7)
  assert.equal(rangeChange(a, { ...b, end: null }), null)
  assert.equal(rangeChange(m('wrist-flexion', 'right', '2026-11-20', 0, 44.6), m('wrist-flexion', 'right', '2026-12-01', 0, 52.4)), 7, 'from the whole degrees shown')
})

test('the sheet shows the affected side, or the side with more visits when that has none', () => {
  const all = rana()
  assert.equal(sheetSide(all, 'AROM', 'right'), 'right')
  assert.equal(sheetSide(all, 'AROM', 'left'), 'left', 'the affected side wins even with fewer visits')
  assert.equal(sheetSide(all, 'AROM', 'unknown'), 'right')
  assert.equal(sheetSide(all, 'AROM', 'both'), 'right')
  assert.equal(sheetSide(all.filter((x) => x.side === 'left'), 'AROM', 'right'), 'left', 'the affected side has no readings')
  assert.equal(visitDays(all, 'AROM', 'right'), 4)
  assert.equal(visitDays(all, 'AROM', 'left'), 1)
})

test('rows are grouped by joint in the form order, with visits as columns and the other side once', () => {
  const sheet = buildSheet(rana(), 'AROM', 'right')
  assert.equal(sheet.other, 'left')
  assert.deepEqual(sheet.visits, ['2026-10-23', '2026-11-06', '2026-11-20', '2026-12-01'])
  assert.deepEqual(
    sheet.groups.map((g) => [g.joint, g.rows.map((r) => r.movement)]),
    [
      ['elbow', ['elbow-flexion']],
      ['wrist', ['wrist-flexion', 'wrist-extension']],
    ],
  )
  const flexion = sheet.groups[1].rows[0]
  assert.deepEqual(flexion.history.map((c) => [c.reading.end, c.change]), [[30, null], [38, 8], [45, 7], [52, 7]])
  assert.equal(flexion.reference.end, 78)
  assert.equal(flexion.status, 'limited')
  const extension = sheet.groups[1].rows[1]
  assert.equal(cellOn(extension, '2026-11-06'), null, 'not measured at that visit')
  assert.equal(cellOn(extension, '2026-12-01').change, 23, 'change since the visit before it was measured')
  assert.equal(extension.reference, null)
})

test('only readings of the chosen type with an end value are on the sheet; the day keeps its last reading', () => {
  const all = [
    ...rana(),
    m('wrist-flexion', 'right', '2026-12-01', 0, 60, { romType: 'PROM' }),
    m('wrist-flexion', 'right', '2026-12-01', 0, null, { time: '15:00' }),
    m('wrist-flexion', 'right', '2026-12-01', 0, 55, { time: '14:00' }),
  ]
  const row = buildSheet(all, 'AROM', 'right').groups[1].rows[0]
  assert.equal(row.history.length, 4)
  assert.equal(row.history[3].reading.end, 55, 'measured again later that day')
  assert.equal(buildSheet(all, 'PROM', 'right').groups[0].rows[0].history[0].reading.end, 60)
})

test("the status follows the newest reading's flag, which the therapist may have changed", () => {
  const all = [...rana(), m('elbow-flexion', 'right', '2026-12-05', 8, 133, { limited: false })]
  assert.equal(buildSheet(all, 'AROM', 'right').groups[0].rows[0].status, 'normal')
  const noNormal = [m('wrist-radial-deviation', 'right', '2026-12-01', 0, 12)]
  assert.equal(buildSheet(noNormal, 'AROM', 'right').groups[0].rows[0].status, 'unknown')
})

test('shortfall adds the start that stops short, and the key row is the one furthest from normal', () => {
  assert.equal(shortfall(m('elbow-flexion', 'right', '2026-12-01', 8, 131), NORMAL['elbow-flexion']), 27)
  assert.equal(shortfall(m('wrist-flexion', 'right', '2026-12-01', 0, 85), NORMAL['wrist-flexion']), -5, 'past normal')
  assert.equal(shortfall(null, NORMAL['wrist-flexion']), null)
  const sheet = buildSheet(rana(), 'AROM', 'right')
  assert.equal(keyRow(sheet.groups[1].rows).movement, 'wrist-flexion', '28° short beats 22°')
  assert.equal(startingRow(sheet).movement, 'wrist-flexion', '28° short beats the elbow’s 27°')
  assert.equal(keyReference(sheet.groups[1].rows).movement, 'wrist-flexion', 'only movements with a reading on the other side')
  assert.equal(keyRow([]), null)
})

test('the body shows both sides of every measured joint, in words', () => {
  const sheet = buildSheet(rana(), 'AROM', 'right')
  assert.deepEqual(bodyStatus(sheet), {
    'right.elbow': 'limited',
    'left.elbow': 'normal',
    'right.wrist': 'limited',
    'left.wrist': 'normal',
  })
  const rightOnly = buildSheet([m('forearm-supination', 'right', '2026-12-01', 0, 75)], 'AROM', 'right')
  assert.deepEqual(bodyStatus(rightOnly), { 'right.forearm': 'normal', 'left.forearm': 'not-measured' })
  assert.deepEqual(unmeasuredJoints(sheet), ['shoulder', 'forearm', 'hand'])
})

test('counts for the summary and the cards', () => {
  const sheet = buildSheet(rana(), 'AROM', 'right')
  assert.deepEqual(groupCount(sheet.groups[1].rows), { limited: 2, measured: 2 })
  assert.deepEqual(sheetSummary(sheet), { limited: 3, measured: 3, compared: 3, better: 3 })
  const worse = buildSheet([...rana(), m('wrist-extension', 'right', '2026-12-05', 0, 20)], 'AROM', 'right')
  assert.equal(sheetSummary(worse).better, 2)
  assert.deepEqual(groupVisits(sheet.groups[1]), ['2026-10-23', '2026-11-06', '2026-11-20', '2026-12-01'])
})

test('a row’s bars share one scale, a little past normal or its furthest reading', () => {
  const sheet = buildSheet(rana(), 'AROM', 'right')
  assert.equal(barScale(sheet.groups[1].rows[0]), 80 * 1.12)
  const past = buildSheet([m('wrist-flexion', 'right', '2026-12-01', 0, 90)], 'AROM', 'right')
  assert.equal(barScale(past.groups[0].rows[0]), 90 * 1.12)
})

test('the chart says the gain since the first visit and what is left to normal, in whole degrees', () => {
  const points = [
    { day: '2026-10-23', end: 30 },
    { day: '2026-11-06', end: 38.4 },
    { day: '2026-12-01', end: 51.6 },
  ]
  assert.deepEqual(progressNumbers(points, NORMAL['wrist-flexion']), { since: 22, firstDay: '2026-10-23', toNormal: 28 })
  assert.deepEqual(progressNumbers(points.slice(0, 1), null), { since: null, firstDay: null, toNormal: null })
  assert.deepEqual(progressNumbers([], null), { since: null, firstDay: null, toNormal: null })
})

test('the degree axis has round ticks with room above every value', () => {
  assert.deepEqual(degreeAxis([30, 52, 80]), { min: 0, max: 100, ticks: [0, 20, 40, 60, 80, 100] })
  assert.deepEqual(degreeAxis([96, 131, 150]).ticks, [0, 40, 80, 120, 160])
  assert.deepEqual(degreeAxis([5, 12, 20]).ticks, [0, 10, 20, 30])
  assert.deepEqual(degreeAxis([-10, 40]).ticks, [-20, 0, 20, 40, 60], 'below zero too')
})

test('labels that would touch are dropped, keeping the newest', () => {
  assert.deepEqual(spacedLabels([0, 100, 200], 50), [true, true, true])
  assert.deepEqual(spacedLabels([0, 30, 60, 200], 50), [true, false, true, true])
  assert.deepEqual(spacedLabels([0], 50), [true])
})

test('body labels never overlap and stay centred on their joints', () => {
  const spots = [
    { y: 100, h: 30 },
    { y: 110, h: 30 },
    { y: 300, h: 30 },
  ]
  const at = spreadLabels(spots, 4)
  assert.ok(at[1] - at[0] >= 34, 'stacked apart')
  assert.equal((at[0] + at[1]) / 2, 105, 'the pair is centred on its two joints')
  assert.equal(at[2], 300, 'a label with room stays at its joint')
  assert.deepEqual(spreadLabels([{ y: 5, h: 30 }], 4, 0), [15], 'kept below the top')
  // Order in, order out, even when given out of order.
  const mixed = spreadLabels([spots[2], spots[0], spots[1]], 4)
  assert.deepEqual(mixed, [at[2], at[0], at[1]])
})

test('the sheet keeps the latest visit and the status, dropping older visits when narrow', () => {
  const c = SHEET_COLUMNS
  assert.equal(sheetWidth(4, true), c.movement + c.reference + 3 * c.visit + c.latest + c.status)
  assert.equal(visitsThatFit(2000, true, 4), 4)
  assert.equal(visitsThatFit(sheetWidth(2, true), true, 4), 2)
  assert.equal(visitsThatFit(sheetWidth(2, true) - 1, true, 4), 1)
  assert.equal(visitsThatFit(100, false, 4), 1, 'never fewer than the latest')
})
