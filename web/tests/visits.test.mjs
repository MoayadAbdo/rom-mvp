import assert from 'node:assert/strict'
import { test } from 'node:test'
import { dayOf, inFormOrder, jointsOf, lastVisit, repeatVisit, visitOf } from '../build-tests/features/records/visits.js'
import { changeHeadline, changesSince } from '../build-tests/features/records/changes.js'
import { bodyStatus, limitedPoints, pickedAt, pointOf } from '../build-tests/features/records/bodyStatus.js'

const session = (id, takenAt, joint, romType = 'AROM') => ({ id, ownerId: 't', patientId: 'p', romType, joint, takenAt, notes: '' })
const reading = (sessionId, takenAt, movement, side, end, limited, romType = 'AROM') => ({
  id: `${sessionId}-${movement}-${side}`,
  ownerId: 't',
  patientId: 'p',
  sessionId,
  takenAt,
  romType,
  movement,
  side,
  start: 0,
  end,
  normal: { start: 0, end: 80, source: 'AAOS' },
  limited,
  limitSetBy: 'app',
  note: '',
  method: { model: 'test' },
})

const SESSIONS = [
  session('a', '2026-12-01T10:10:00', 'elbow'),
  session('b', '2026-12-01T10:20:00', 'wrist'),
  session('c', '2026-12-09T10:10:00', 'wrist', 'PROM'),
  session('d', '2026-12-09T10:30:00', 'forearm', 'PROM'),
]

test('a visit is the sessions saved on the same day, oldest first', () => {
  assert.equal(dayOf('2026-12-09T10:10:00'), '2026-12-09')
  assert.deepEqual(visitOf(SESSIONS, SESSIONS[1]).map((s) => s.id), ['a', 'b'])
  assert.deepEqual(lastVisit([...SESSIONS].reverse()).map((s) => s.id), ['c', 'd'])
  assert.deepEqual(lastVisit([]), [])
})

test('repeat last visit takes every movement of that day, its type and its sides', () => {
  const measurements = [
    reading('a', '2026-12-01T10:10:00', 'elbow-flexion', 'right', 131, true),
    reading('c', '2026-12-09T10:10:00', 'wrist-extension', 'right', 51, true, 'PROM'),
    reading('c', '2026-12-09T10:10:00', 'wrist-flexion', 'right', 57, true, 'PROM'),
    reading('d', '2026-12-09T10:30:00', 'forearm-pronation', 'left', 73, false, 'PROM'),
  ]
  assert.deepEqual(repeatVisit(SESSIONS, measurements), {
    romType: 'PROM',
    movements: ['forearm-pronation', 'wrist-flexion', 'wrist-extension'],
    sides: 'both',
  })
  assert.equal(repeatVisit([], []), null)
  assert.equal(repeatVisit(SESSIONS.slice(0, 1), measurements.slice(0, 1)).sides, 'right')
})

test('a visit is measured joint by joint, in the recording form order', () => {
  assert.deepEqual(inFormOrder(['wrist-flexion', 'elbow-flexion', 'wrist-flexion']), ['elbow-flexion', 'wrist-flexion'])
  assert.deepEqual(jointsOf(['wrist-flexion', 'thumb-mp', 'forearm-supination', 'wrist-extension']), [
    { joint: 'forearm', movements: ['forearm-supination'] },
    { joint: 'wrist', movements: ['wrist-flexion', 'wrist-extension'] },
    { joint: 'thumb', movements: ['thumb-mp'] },
  ])
})

test('what changed compares each reading with the latest earlier one of the same type and side', () => {
  const all = [
    reading('a', '2026-11-20T10:00:00', 'wrist-ulnar-deviation', 'right', 15, true),
    reading('b', '2026-12-01T10:00:00', 'wrist-ulnar-deviation', 'right', 18, true),
    reading('b', '2026-12-01T10:00:00', 'wrist-flexion', 'right', 52, true),
    reading('x', '2026-12-01T11:00:00', 'wrist-flexion', 'right', 70, false, 'PROM'),
    reading('c', '2026-12-09T10:00:00', 'wrist-ulnar-deviation', 'right', 20, false),
    reading('c', '2026-12-09T10:00:00', 'wrist-flexion', 'right', 57, true),
    reading('c', '2026-12-09T10:00:00', 'wrist-flexion', 'left', 78, false),
  ]
  const changes = changesSince(all.filter((m) => m.sessionId === 'c'), all)
  assert.deepEqual(
    changes.map((c) => [c.movement, c.side, c.before?.end ?? null, c.delta]),
    [
      ['wrist-flexion', 'left', null, null],
      ['wrist-flexion', 'right', 52, 5],
      ['wrist-ulnar-deviation', 'right', 18, 2],
    ],
  )
  const head = changeHeadline(changes)
  assert.deepEqual(head.nowNormal.map((c) => c.movement), ['wrist-ulnar-deviation'])
  assert.equal(head.nowLimited.length, 0)
  assert.equal(head.limited, 1)
  assert.equal(head.limitedBefore, null, 'the left side was not measured before, so no "down from"')
  assert.equal(changeHeadline(changes.slice(1)).limitedBefore, 2)
})

test('the body says limited where any latest reading there is limited, and not measured elsewhere', () => {
  assert.equal(pointOf('forearm-supination', 'right'), 'right.forearm')
  assert.equal(pointOf('index-mp', 'left'), 'left.hand')
  const all = [
    reading('a', '2026-12-01T10:00:00', 'wrist-flexion', 'right', 52, true),
    reading('a', '2026-12-01T10:00:00', 'wrist-ulnar-deviation', 'right', 28, false),
    reading('a', '2026-12-01T10:00:00', 'wrist-flexion', 'left', 78, false),
    reading('b', '2026-12-09T10:00:00', 'elbow-flexion', 'right', 120, null),
  ]
  assert.deepEqual(bodyStatus(all), { 'right.wrist': 'limited', 'left.wrist': 'normal' })
  assert.deepEqual(limitedPoints(all), { 'right.wrist': 'limited' })
  const both = bodyStatus(all, { sides: ['right'] })
  assert.equal(both['right.wrist'], 'limited')
  assert.equal(both['right.shoulder'], 'not-measured')
  assert.equal(both['right.elbow'], 'not-measured', "no flag means the app can't tell")
  assert.deepEqual(pickedAt(['wrist-flexion', 'wrist-extension', 'elbow-flexion'], ['right']), { 'right.wrist': 2, 'right.elbow': 1 })
})
