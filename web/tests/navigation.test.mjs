import assert from 'node:assert/strict'
import { test } from 'node:test'
import { href, parseRoute } from '../build-tests/features/navigation/route.js'
import { armOrder, limitedNow, readingsFrom, repeatOf } from '../build-tests/features/records/sessionPlan.js'

test('every screen survives a trip through the address', () => {
  const routes = [
    { screen: 'patients' },
    { screen: 'new-patient' },
    { screen: 'patient', patientId: 'a b/c' },
    { screen: 'edit-patient', patientId: 'p1' },
    { screen: 'start-session', patientId: 'p1', repeat: false },
    { screen: 'start-session', patientId: 'p1', repeat: true },
    { screen: 'session', patientId: 'p1', sessionId: 's1', justSaved: false },
    { screen: 'session', patientId: 'p1', sessionId: 's1', justSaved: true },
    { screen: 'report', patientId: 'p1' },
    { screen: 'quick-measure' },
  ]
  for (const route of routes) assert.deepEqual(parseRoute(href(route)), route)
})

test('an empty or unknown address opens the patient list', () => {
  assert.deepEqual(parseRoute(''), { screen: 'patients' })
  assert.deepEqual(parseRoute('#/nowhere'), { screen: 'patients' })
  assert.deepEqual(parseRoute('#/patients/p1/nowhere'), { screen: 'patient', patientId: 'p1' })
})

test('with both sides, the side that is not affected is measured first', () => {
  assert.deepEqual(armOrder('both', 'left'), ['right', 'left'])
  assert.deepEqual(armOrder('both', 'right'), ['left', 'right'])
  assert.deepEqual(armOrder('both', 'unknown'), ['left', 'right'])
  assert.deepEqual(armOrder('right', 'left'), ['right'])
})

test("a movement's held readings become one reading per measured arm", () => {
  const normal = { start: 0, end: 150, source: 'AAOS' }
  const results = { left: { start: 2, end: 140 }, right: { start: null, end: null } }
  const readings = readingsFrom(results, ['left'], 'elbow-flexion', normal, { model: 'rtmpose' })
  assert.deepEqual(readings, [{ movement: 'elbow-flexion', side: 'left', start: 2, end: 140, normal, method: { model: 'rtmpose' } }])
})

test('repeating a session copies its type, joint, movements and sides', () => {
  const session = { id: 's1', romType: 'PROM', joint: 'wrist' }
  const m = (movement, side, sessionId = 's1') => ({ movement, side, sessionId })
  const measurements = [m('wrist-ulnar-deviation', 'left'), m('wrist-ulnar-deviation', 'right'), m('wrist-radial-deviation', 'left'), m('elbow-flexion', 'left', 's0')]
  assert.deepEqual(repeatOf(session, measurements), {
    romType: 'PROM',
    joint: 'wrist',
    movements: ['wrist-ulnar-deviation', 'wrist-radial-deviation'],
    sides: 'both',
  })
  assert.equal(repeatOf(session, [m('wrist-ulnar-deviation', 'right')]).sides, 'right')
})

test('the patient list counts limited sides at their latest reading only', () => {
  const m = (side, end, limited, takenAt) => ({ movement: 'elbow-flexion', romType: 'AROM', side, start: 0, end, limited, takenAt })
  const all = [m('right', 100, true, '2026-11-01'), m('right', 145, false, '2026-12-01'), m('left', 90, true, '2026-12-01')]
  assert.deepEqual(limitedNow(all), { limited: 1, measured: 2 })
  assert.deepEqual(limitedNow([]), { limited: 0, measured: 0 })
})
