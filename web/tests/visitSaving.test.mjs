import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LocalRecordsStore } from '../build-tests/features/records/LocalRecordsStore.js'
import { MemoryBackend } from '../build-tests/features/records/MemoryBackend.js'
import { InvalidInputError } from '../build-tests/features/records/RecordsStore.js'
import { VisitSaver } from '../build-tests/features/records/VisitSaver.js'
import { dayOf, inUnfinishedVisit, unfinishedVisits, visitToContinue } from '../build-tests/features/records/visits.js'
import { currentReadings, currentSessions, earlierTries } from '../build-tests/features/records/earlierTries.js'
import { buildSheet } from '../build-tests/features/records/patientSheet.js'
import { patientLatest } from '../build-tests/features/records/latestSummary.js'
import { limitedPoints } from '../build-tests/features/records/bodyStatus.js'
import { changesSince } from '../build-tests/features/records/changes.js'

const ME = { id: 'therapist-a', name: 'A' }
const method = { model: 'test' }
const elbow = [{ movement: 'elbow-flexion', side: 'right', start: 0, end: 140, normal: null, method }]
const shoulder = [{ movement: 'shoulder-flexion', side: 'right', start: 5, end: 150, normal: null, method }]

function setup() {
  let n = 0
  let t = Date.parse('2026-12-01T09:00:00Z')
  const deps = { now: () => new Date((t += 60_000)), newId: () => `id-${++n}` }
  const backend = new MemoryBackend()
  return { backend, store: new LocalRecordsStore(backend, ME, deps) }
}
const visit = (id, joints) => ({ id, joints })
const session = (id, takenAt, joint, v, romType = 'AROM') => ({ id, ownerId: 't', patientId: 'p', romType, joint, takenAt, notes: '', ...(v ? { visit: v } : {}) })
const TODAY = dayOf('2026-12-01T09:00:00Z')
/** The New visit screen's saver, started on these joints; its new visits are v1, v2, … */
function saverFor(store, patientId, joints, { earlier = [], romType = 'AROM' } = {}) {
  let n = 0
  const saver = new VisitSaver(store, patientId, earlier, () => `v${++n}`)
  saver.start(romType, joints, TODAY)
  return saver
}
/** Saves through the store, except the next `fails` saves, which fail. */
function flakyStore(store) {
  const flaky = { fails: 0, saveSession: (...args) => (flaky.fails-- > 0 ? Promise.reject(new Error('disk full')) : store.saveSession(...args)) }
  return flaky
}

test('a session keeps the visit it was saved in; a visit needs an id and known joints, its own among them', async () => {
  const { store } = setup()
  const p = await store.addPatient({ name: 'P', fileNumber: '', affectedSide: 'right', notes: '' })
  const { session: s } = await store.saveSession(p.id, { romType: 'AROM', joint: 'shoulder', notes: '', visit: visit('v1', ['shoulder', 'elbow']) }, shoulder)
  assert.deepEqual((await store.listSessions(p.id))[0].visit, { id: 'v1', joints: ['shoulder', 'elbow'], finished: false })
  assert.deepEqual(s.visit, { id: 'v1', joints: ['shoulder', 'elbow'], finished: false })
  const bad = [visit('', ['shoulder']), visit('v', ['knee', 'shoulder']), visit('v', ['elbow']), visit('x'.repeat(65), ['shoulder']), null]
  for (const v of bad) await assert.rejects(store.saveSession(p.id, { romType: 'AROM', joint: 'shoulder', notes: '', visit: v }, shoulder), InvalidInputError)
  const { session: plain } = await store.saveSession(p.id, { romType: 'AROM', joint: 'elbow', notes: '' }, elbow)
  assert.equal('visit' in plain, false, 'without a visit: saved as before')
})

test('a joint measured again in the same visit keeps both sessions; nothing is deleted', async () => {
  const { store } = setup()
  const p = await store.addPatient({ name: 'P', fileNumber: '', affectedSide: 'right', notes: '' })
  const save = (v, readings = shoulder) => store.saveSession(p.id, { romType: 'AROM', joint: 'shoulder', notes: '', visit: v }, readings)
  const first = await save(visit('v1', ['shoulder', 'elbow']))
  await save(visit('v0', ['shoulder']))
  const again = await save(visit('v1', ['shoulder', 'elbow']), [{ ...shoulder[0], end: 160 }])
  const sessions = await store.listSessions(p.id)
  assert.equal(sessions.length, 3)
  assert.deepEqual([...earlierTries(sessions)], [first.session.id], 'only the earlier v1 shoulder; v0 is another visit')
  const all = await store.listMeasurements(p.id)
  assert.deepEqual(all.map((m) => m.end).sort(), [150, 150, 160], 'every reading kept')
  const current = currentReadings(sessions, all)
  assert.deepEqual(current.map((m) => m.sessionId).sort(), [again.session.id, sessions.find((s) => s.visit.id === 'v0').id].sort())
})

test('old records without a visit stay readable and count as finished visits', async () => {
  const { backend, store } = setup()
  const p = await store.addPatient({ name: 'P', fileNumber: '', affectedSide: 'right', notes: '' })
  // As an older version saved it: no visit field.
  await backend.write([{ put: 'sessions', row: { id: 'old', ownerId: ME.id, patientId: p.id, romType: 'AROM', joint: 'elbow', takenAt: '2026-11-01T10:00:00Z', notes: '' } }])
  const sessions = await store.listSessions(p.id)
  assert.equal(sessions[0].id, 'old')
  assert.equal(unfinishedVisits(sessions).size, 0)
  assert.equal(inUnfinishedVisit(sessions[0], unfinishedVisits(sessions)), false)
  assert.equal(visitToContinue(sessions, 'AROM', dayOf('2026-11-01T10:00:00Z')), null)
  // A new visit's elbow doesn't replace it.
  await store.saveSession(p.id, { romType: 'AROM', joint: 'elbow', notes: '', visit: visit('v1', ['elbow']) }, elbow)
  assert.ok((await store.listSessions(p.id)).some((s) => s.id === 'old'))
})

test('a visit is "Not finished" while a planned joint has no session; its newest session holds the plan', () => {
  const plan = ['shoulder', 'elbow']
  const half = [session('a', '2026-12-01T09:00:00Z', 'shoulder', visit('v1', plan))]
  assert.deepEqual([...unfinishedVisits(half)], ['v1'])
  assert.equal(inUnfinishedVisit(half[0], unfinishedVisits(half)), true)
  const whole = [...half, session('b', '2026-12-01T09:05:00Z', 'elbow', visit('v1', plan))]
  assert.equal(unfinishedVisits(whole).size, 0)
  // Started again with only the elbow left to do: the visit is done once the elbow is.
  const replanned = [...half, session('c', '2026-12-01T09:20:00Z', 'elbow', visit('v1', ['elbow']))]
  assert.equal(unfinishedVisits(replanned).size, 0)
  const mixed = [session('old', '2026-11-01T09:00:00Z', 'wrist'), ...half]
  assert.deepEqual([...unfinishedVisits(mixed)], ['v1'])
  assert.equal(inUnfinishedVisit(mixed[0], unfinishedVisits(mixed)), false)
})

test('deleting a joint of a finished visit keeps it finished, so the next visit that day is a new one', async () => {
  for (const removed of ['shoulder', 'elbow']) {
    const { store } = setup()
    const p = await store.addPatient({ name: 'P', fileNumber: '', affectedSide: 'right', notes: '' })
    const saver = saverFor(store, p.id, ['shoulder', 'elbow'])
    await saver.save('shoulder', shoulder)
    await saver.save('elbow', elbow)
    await saver.finish()
    await store.deleteSession(saver.sessions.find((s) => s.joint === removed).id)
    const left = await store.listSessions(p.id)
    assert.equal(left.length, 1)
    assert.equal(unfinishedVisits(left).size, 0, `${removed} deleted: still finished`)
    assert.equal(visitToContinue(left, 'AROM', TODAY), null, `${removed} deleted: a new visit`)
  }
})

test('deleting a joint of an unfinished visit keeps it unfinished and carried on', async () => {
  const { store } = setup()
  const p = await store.addPatient({ name: 'P', fileNumber: '', affectedSide: 'right', notes: '' })
  const saver = saverFor(store, p.id, ['shoulder', 'elbow', 'wrist'])
  await saver.save('shoulder', shoulder)
  await saver.save('elbow', elbow)
  await store.deleteSession(saver.sessions.find((s) => s.joint === 'elbow').id)
  const left = await store.listSessions(p.id)
  assert.deepEqual([...unfinishedVisits(left)], ['v1'])
  assert.equal(visitToContinue(left, 'AROM', TODAY), 'v1')
})

test('records-v4 visits, saved before a visit kept whether it finished, still read by their joints', async () => {
  const { backend, store } = setup()
  const p = await store.addPatient({ name: 'P', fileNumber: '', affectedSide: 'right', notes: '' })
  const v4 = (id, joint, takenAt) => ({ id, ownerId: ME.id, patientId: p.id, romType: 'AROM', joint, takenAt, notes: '', visit: visit('v4', ['shoulder', 'elbow']) })
  await backend.write([{ put: 'sessions', row: v4('a', 'shoulder', '2026-12-01T09:00:30Z') }])
  assert.deepEqual([...unfinishedVisits(await store.listSessions(p.id))], ['v4'])
  assert.equal(visitToContinue(await store.listSessions(p.id), 'AROM', TODAY), 'v4')
  await backend.write([{ put: 'sessions', row: v4('b', 'elbow', '2026-12-01T09:00:40Z') }])
  assert.equal(unfinishedVisits(await store.listSessions(p.id)).size, 0)
  // Carried on and finished now: every session of the visit says so.
  await backend.write([{ delete: 'sessions', id: 'b' }])
  await saverFor(store, p.id, ['shoulder', 'elbow'], { earlier: await store.listSessions(p.id) }).save('elbow', elbow)
  const after = await store.listSessions(p.id)
  assert.deepEqual(after.map((s) => [s.joint, s.visit.id, s.visit.finished]).sort(), [['elbow', 'v4', true], ['shoulder', 'v4', true]])
})

test('starting again the same day with the same ROM type carries on the unfinished visit, never another day\'s', () => {
  const today = dayOf('2026-12-01T09:00:00Z')
  const half = [session('a', '2026-12-01T09:00:00Z', 'shoulder', visit('v1', ['shoulder', 'elbow']))]
  assert.equal(visitToContinue(half, 'AROM', today), 'v1')
  assert.equal(visitToContinue(half, 'PROM', today), null, 'another ROM type: a new visit')
  assert.equal(visitToContinue(half, 'AROM', dayOf('2026-12-03T09:00:00Z')), null, 'another day: a new visit')
  const done = [...half, session('b', '2026-12-01T09:05:00Z', 'elbow', visit('v1', ['shoulder', 'elbow']))]
  assert.equal(visitToContinue(done, 'AROM', today), null, 'finished: a new visit')
  assert.equal(visitToContinue([], 'AROM', today), null)
})

test('the visit saver saves each joint at once, tries a failed one again at the end, and ends on the last joint', async () => {
  const { store } = setup()
  const p = await store.addPatient({ name: 'P', fileNumber: '', affectedSide: 'right', notes: '' })
  let failNext = false
  const flaky = {
    saveSession: (...args) => {
      if (failNext) {
        failNext = false
        return Promise.reject(new Error('disk full'))
      }
      return store.saveSession(...args)
    },
  }
  const saver = saverFor(flaky, p.id, ['shoulder', 'elbow'])
  await saver.save('shoulder', shoulder)
  const kept = await store.listSessions(p.id)
  assert.deepEqual(kept.map((s) => s.joint), ['shoulder'], 'saved before the visit ends')
  assert.deepEqual([...unfinishedVisits(kept)], ['v1'], 'left now, the visit shows "Not finished"')
  failNext = true
  await saver.save('elbow', elbow)
  assert.equal((await store.listSessions(p.id)).length, 1, 'the elbow save failed')
  const last = await saver.finish()
  assert.equal(last.joint, 'elbow')
  const all = await store.listSessions(p.id)
  assert.deepEqual(all.map((s) => s.joint).sort(), ['elbow', 'shoulder'])
  assert.equal(unfinishedVisits(all).size, 0)
  assert.deepEqual(saver.sessions.map((s) => s.joint), ['shoulder', 'elbow'])
})

test('the visit saver keeps failing joints for the retry button', async () => {
  const broken = { saveSession: () => Promise.reject(new Error('no')) }
  const saver = saverFor(broken, 'p', ['elbow'])
  await saver.save('elbow', elbow)
  await assert.rejects(saver.finish())
  await assert.rejects(saver.finish(), 'still not saved')
})

test('Stop then Start: the same saver keeps a failed save, tries it again, and carries on the same visit', async () => {
  const { store } = setup()
  const p = await store.addPatient({ name: 'P', fileNumber: '', affectedSide: 'right', notes: '' })
  const flaky = flakyStore(store)
  const saver = saverFor(flaky, p.id, ['shoulder', 'elbow'])
  flaky.fails = 2
  await saver.save('shoulder', shoulder)
  assert.equal(await saver.retry(), false, 'Stop: tried again, still failing, so "Couldn’t save. Try again."')
  assert.equal((await store.listSessions(p.id)).length, 0)
  assert.equal(await saver.retry(), true, 'Try again: saved')
  assert.equal(saver.start('AROM', ['shoulder', 'elbow'], TODAY).id, 'v1', 'Start: the same visit')
  saver.start('AROM', ['shoulder', 'elbow'], TODAY)
  assert.equal(saver.start('AROM', ['elbow'], TODAY).id, 'v1', 'Stop and Start again, nothing measured between: still the same visit')
  await saver.save('elbow', elbow)
  assert.equal((await saver.finish()).joint, 'elbow')
  const all = await store.listSessions(p.id)
  assert.deepEqual(all.map((s) => s.joint).sort(), ['elbow', 'shoulder'])
  assert.deepEqual([...new Set(all.map((s) => s.visit.id))], ['v1'], 'one visit')
  assert.deepEqual((await store.listMeasurements(p.id)).map((m) => m.end).sort(), [140, 150], 'the failed shoulder readings are kept')
  assert.equal(unfinishedVisits(all).size, 0)
})

test('Stop, then another ROM type: a new visit as before, and the failed save is kept with its own type and visit', async () => {
  const { store } = setup()
  const p = await store.addPatient({ name: 'P', fileNumber: '', affectedSide: 'right', notes: '' })
  const flaky = flakyStore(store)
  const saver = saverFor(flaky, p.id, ['shoulder', 'elbow'])
  flaky.fails = 2
  await saver.save('shoulder', shoulder)
  assert.equal(await saver.retry(), false)
  assert.equal(saver.start('PROM', ['elbow'], TODAY).id, 'v2')
  await saver.save('elbow', elbow)
  await saver.finish()
  const all = await store.listSessions(p.id)
  assert.deepEqual(all.map((s) => [s.romType, s.joint, s.visit.id]).sort(), [['AROM', 'shoulder', 'v1'], ['PROM', 'elbow', 'v2']])
  assert.deepEqual([...unfinishedVisits(all)], ['v1'], 'the AROM visit still misses its elbow')
})

test('Try again pressed twice saves a failed joint once', async () => {
  const { store } = setup()
  const p = await store.addPatient({ name: 'P', fileNumber: '', affectedSide: 'right', notes: '' })
  const flaky = flakyStore(store)
  const saver = saverFor(flaky, p.id, ['shoulder'])
  flaky.fails = 1
  await saver.save('shoulder', shoulder)
  assert.deepEqual(await Promise.all([saver.retry(), saver.retry()]), [true, true])
  assert.equal((await store.listSessions(p.id)).length, 1)
})

test('the first Start reads older records: no visit means a new one; an unfinished visit from before today\'s update is carried on', () => {
  const firstStart = (earlier, joints) => new VisitSaver({}, 'p', earlier, () => 'new').start('AROM', joints, TODAY).id
  assert.equal(firstStart([session('old', '2026-12-01T09:00:00Z', 'elbow')], ['elbow']), 'new')
  // Saved by records-v4, before a visit kept whether it finished.
  const v4 = [session('a', '2026-12-01T09:00:00Z', 'shoulder', visit('v4-visit', ['shoulder', 'elbow']))]
  assert.equal(firstStart(v4, ['shoulder', 'elbow']), 'v4-visit')
})

test('coming back after leaving: the carried-on visit keeps both shoulder tries, counts the newest, then it is finished', async () => {
  const { store } = setup()
  const p = await store.addPatient({ name: 'P', fileNumber: '', affectedSide: 'right', notes: '' })
  await saverFor(store, p.id, ['shoulder', 'elbow']).save('shoulder', shoulder)
  // Reload: the screen starts over with the same plan; the app carries on the visit it finds.
  const sessions = await store.listSessions(p.id)
  const again = new VisitSaver(store, p.id, sessions, () => 'new')
  assert.equal(again.start('AROM', ['shoulder', 'elbow'], dayOf(sessions[0].takenAt)).id, 'v1')
  await again.save('shoulder', shoulder)
  await again.save('elbow', elbow)
  await again.finish()
  const after = await store.listSessions(p.id)
  assert.deepEqual(after.map((s) => s.joint).sort(), ['elbow', 'shoulder', 'shoulder'], 'both shoulder tries kept')
  assert.deepEqual(currentSessions(after).map((s) => s.joint).sort(), ['elbow', 'shoulder'], 'one per joint counted')
  assert.equal(new Set(after.map((s) => s.visit.id)).size, 1, 'one visit')
  assert.equal(unfinishedVisits(after).size, 0)
})

test('a re-measured joint: every summary shows the newest try, the details both; counts do not double', async () => {
  const { store } = setup()
  const p = await store.addPatient({ name: 'P', fileNumber: '', affectedSide: 'right', notes: '' })
  const normal = { start: 0, end: 180, source: 'AAOS' }
  const try1 = [{ ...shoulder[0], end: 100, normal }]
  const try2 = [{ ...shoulder[0], end: 178, normal }]
  const v = visit('v1', ['shoulder'])
  const first = await store.saveSession(p.id, { romType: 'AROM', joint: 'shoulder', notes: '', visit: v }, try1)
  const second = await store.saveSession(p.id, { romType: 'AROM', joint: 'shoulder', notes: '', visit: v }, try2)
  assert.deepEqual([first.measurements[0].limited, second.measurements[0].limited], [true, false])
  const sessions = await store.listSessions(p.id)
  const all = await store.listMeasurements(p.id)
  const current = currentReadings(sessions, all)
  // Summaries: the sheet (cards, chart, report), the latest line, the limited marks and counts.
  const sheet = buildSheet(current, 'AROM', 'right')
  const row = sheet.groups.flatMap((g) => g.rows).find((r) => r.movement === 'shoulder-flexion')
  assert.deepEqual(row.history.map((c) => c.reading.end), [178])
  assert.equal(row.status, 'normal')
  assert.deepEqual(patientLatest(current, 'right'), { limited: 0, total: 1, side: 'right', day: dayOf(second.session.takenAt) })
  assert.deepEqual(limitedPoints(current), {}, 'the earlier try being limited marks nothing')
  assert.equal(current.length, 1, 'readings counted once')
  assert.equal(currentSessions(sessions).length, 1, 'sessions counted once')
  assert.equal(changesSince(current, current).length, 1, 'one change line, not two')
  // Details: both sessions with their own readings, the earlier one marked.
  assert.equal(sessions.length, 2)
  assert.deepEqual([...earlierTries(sessions)], [first.session.id])
  assert.deepEqual(all.filter((m) => m.sessionId === first.session.id).map((m) => m.end), [100])
})

test('earlier tries: none in old records or across visits or joints', () => {
  const old = [session('a', '2026-11-01T09:00:00Z', 'shoulder'), session('b', '2026-11-01T09:10:00Z', 'shoulder')]
  assert.equal(earlierTries(old).size, 0, 'old records read the same')
  const reading = (sessionId) => ({ id: `${sessionId}-r`, sessionId })
  assert.equal(currentReadings(old, [reading('a'), reading('b')]).length, 2)
  const mixed = [
    session('c', '2026-12-01T09:00:00Z', 'shoulder', visit('v1', ['shoulder', 'elbow'])),
    session('d', '2026-12-01T09:05:00Z', 'elbow', visit('v1', ['shoulder', 'elbow'])),
    session('e', '2026-12-02T09:00:00Z', 'shoulder', visit('v2', ['shoulder'])),
  ]
  assert.equal(earlierTries(mixed).size, 0)
})
