import assert from 'node:assert/strict'
import { test } from 'node:test'
import { MemoryBackend } from '../build-tests/features/records/MemoryBackend.js'
import { LocalRecordsStore } from '../build-tests/features/records/LocalRecordsStore.js'
import { InvalidInputError, NotFoundError } from '../build-tests/features/records/RecordsStore.js'
import { addDemoPatients, DEMO_PATIENTS } from '../build-tests/features/records/demoData.js'
import { DemoAuth } from '../build-tests/features/auth/DemoAuth.js'

const ME = { id: 'therapist-a', name: 'A' }
const OTHER = { id: 'therapist-b', name: 'B' }
const ELBOW_NORMAL = { start: 0, end: 150, source: 'AAOS' }

function setup() {
  let n = 0
  let t = Date.parse('2026-12-01T09:00:00Z')
  const deps = { now: () => new Date((t += 60_000)), newId: () => `id-${++n}` }
  const backend = new MemoryBackend()
  return { backend, mine: new LocalRecordsStore(backend, ME, deps), theirs: new LocalRecordsStore(backend, OTHER, deps) }
}

const patient = (name = 'Test Person') => ({ name, fileNumber: ' F-1 ', affectedSide: 'right', notes: '' })
const reading = (side, start, end) => ({ movement: 'elbow-flexion', side, start, end, normal: ELBOW_NORMAL, method: { model: 'test' } })

test('adds patients, trims text and lists them by name', async () => {
  const { mine } = setup()
  await mine.addPatient(patient('Zed'))
  const added = await mine.addPatient(patient('  Amal  '))
  assert.equal(added.name, 'Amal')
  assert.equal(added.fileNumber, 'F-1')
  assert.equal(added.ownerId, ME.id)
  assert.deepEqual((await mine.listPatients()).map((p) => p.name), ['Amal', 'Zed'])
})

test('a patient needs a name, and text has a length limit', async () => {
  const { mine } = setup()
  await assert.rejects(mine.addPatient(patient('   ')), (e) => e instanceof InvalidInputError && e.field === 'name')
  await assert.rejects(mine.addPatient({ ...patient(), notes: 'x'.repeat(2001) }), InvalidInputError)
  await assert.rejects(mine.addPatient({ ...patient(), affectedSide: 'up' }), InvalidInputError)
})

test("another therapist can't see, change or delete my patients or their records", async () => {
  const { mine, theirs } = setup()
  const p = await mine.addPatient(patient())
  const { measurements, session } = await mine.saveSession(p.id, { romType: 'AROM', joint: 'elbow', notes: '' }, [reading('right', 5, 120)])

  assert.deepEqual(await theirs.listPatients(), [])
  assert.equal(await theirs.getPatient(p.id), null)
  await assert.rejects(theirs.updatePatient(p.id, patient('Taken')), NotFoundError)
  await assert.rejects(theirs.deletePatient(p.id), NotFoundError)
  await assert.rejects(theirs.listSessions(p.id), NotFoundError)
  await assert.rejects(theirs.listMeasurements(p.id), NotFoundError)
  await assert.rejects(theirs.saveSession(p.id, { romType: 'AROM', joint: 'elbow', notes: '' }, []), NotFoundError)
  await assert.rejects(theirs.updateMeasurement(measurements[0].id, { limited: false }), NotFoundError)
  await assert.rejects(theirs.deleteSession(session.id), NotFoundError)
  await assert.rejects(theirs.updateSessionNotes(session.id, 'mine now'), NotFoundError)

  // ...and mine are untouched.
  assert.equal((await mine.getPatient(p.id)).name, 'Test Person')
  assert.equal((await mine.listMeasurements(p.id)).length, 1)
})

test('saving a session keeps its readings, flags limitations and dates the patient', async () => {
  const { mine } = setup()
  const p = await mine.addPatient(patient())
  const saved = await mine.saveSession(p.id, { romType: 'PROM', joint: 'elbow', notes: 'after splint' }, [
    reading('left', 0, 148),
    reading('right', 20, 110),
    reading('right', null, null), // both steps skipped: nothing to keep
  ])
  assert.equal(saved.measurements.length, 2)
  const [left, right] = saved.measurements
  assert.equal(left.romType, 'PROM')
  assert.equal(left.limited, false)
  assert.equal(right.limited, true)
  assert.equal(right.limitSetBy, 'app')
  assert.equal((await mine.getPatient(p.id)).lastSessionAt, saved.session.takenAt)
  assert.deepEqual((await mine.listSessions(p.id)).map((s) => s.notes), ['after splint'])
})

test('a session only takes movements of its joint, and known ROM types', async () => {
  const { mine } = setup()
  const p = await mine.addPatient(patient())
  await assert.rejects(mine.saveSession(p.id, { romType: 'AROM', joint: 'wrist', notes: '' }, [reading('left', 0, 140)]), InvalidInputError)
  await assert.rejects(mine.saveSession(p.id, { romType: 'XROM', joint: 'elbow', notes: '' }, []), InvalidInputError)
})

test('the therapist can change the flag; the change is marked as theirs', async () => {
  const { mine } = setup()
  const p = await mine.addPatient(patient())
  const { measurements } = await mine.saveSession(p.id, { romType: 'AROM', joint: 'elbow', notes: '' }, [reading('right', 0, 100)])
  const changed = await mine.updateMeasurement(measurements[0].id, { limited: false, note: ' pain at end range ' })
  assert.equal(changed.limited, false)
  assert.equal(changed.limitSetBy, 'therapist')
  assert.equal(changed.note, 'pain at end range')
})

test('a session note can be added after saving', async () => {
  const { mine } = setup()
  const p = await mine.addPatient(patient())
  const { session } = await mine.saveSession(p.id, { romType: 'AROM', joint: 'elbow', notes: '' }, [reading('right', 0, 100)])
  await mine.updateSessionNotes(session.id, ' swelling after exercise ')
  assert.equal((await mine.listSessions(p.id))[0].notes, 'swelling after exercise')
})

test('deleting a session or a patient removes everything under it', async () => {
  const { mine, backend } = setup()
  const p = await mine.addPatient(patient())
  const first = await mine.saveSession(p.id, { romType: 'AROM', joint: 'elbow', notes: '' }, [reading('left', 0, 140)])
  const second = await mine.saveSession(p.id, { romType: 'AROM', joint: 'elbow', notes: '' }, [reading('left', 0, 145)])
  await mine.deleteSession(second.session.id)
  assert.equal((await mine.listMeasurements(p.id)).length, 1)
  assert.equal((await mine.getPatient(p.id)).lastSessionAt, first.session.takenAt)
  await mine.deletePatient(p.id)
  assert.equal(await mine.getPatient(p.id), null)
  assert.deepEqual(await backend.find('measurements', 'patientId', p.id), [])
  assert.deepEqual(await backend.find('sessions', 'patientId', p.id), [])
})

test('the memory backend writes all changes or none', async () => {
  const backend = new MemoryBackend()
  const row = { id: 'p1', ownerId: 'x' }
  await assert.rejects(backend.write([{ put: 'patients', row }, { put: 'nope', row }]))
  assert.equal(await backend.get('patients', 'p1'), undefined)
})

test('the made-up patients a new account starts with have realistic names and their sessions', async () => {
  const backend = new MemoryBackend()
  let n = 0
  await addDemoPatients(backend, ME, new Date('2026-12-03T12:00:00Z'), () => `d-${++n}`)
  const store = new LocalRecordsStore(backend, ME)
  const patients = await store.listPatients()
  assert.equal(patients.length, DEMO_PATIENTS.length)
  assert.ok(patients.every((p) => !/example|demo|test|sample/i.test(`${p.name} ${p.fileNumber} ${p.notes}`)), 'reads like a real list')
  const rana = patients.find((p) => p.name === 'Rana Khalil')
  const sessions = await store.listSessions(rana.id)
  assert.equal(sessions.length, DEMO_PATIENTS.find((p) => p.name === 'Rana Khalil').sessions.length)
  assert.ok(sessions[0].takenAt > sessions[sessions.length - 1].takenAt, 'newest first')
  // Every patient with readings has several visit days, so the charts show a line.
  for (const p of patients.filter((x) => x.name !== 'Karim Daoud')) {
    const days = new Set((await store.listSessions(p.id)).map((s) => s.takenAt.slice(0, 10)))
    assert.ok(days.size >= 4, `${p.name} has ${days.size} visit days`)
  }
})

function memoryStorage() {
  const map = new Map()
  return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, String(v)), removeItem: (k) => map.delete(k) }
}

test('demo sign-in remembers the name, and the same name gets the same account back', async () => {
  let n = 0
  const auth = new DemoAuth(memoryStorage(), () => `u${++n}`)
  assert.equal(await auth.current(), null)
  const first = await auth.signIn(' Dr Demo ')
  assert.equal(first.name, 'Dr Demo')
  assert.deepEqual(await auth.current(), first)
  await auth.signOut()
  assert.equal(await auth.current(), null)
  assert.equal((await auth.signIn('dr demo')).id, first.id)
  assert.notEqual((await auth.signIn('Someone else')).id, first.id)
  await assert.rejects(auth.signIn('  '))
})

test('each patient keeps the body picture chosen for their page; older records show the woman', async () => {
  const { figureOf, figureArt } = await import('../build-tests/features/records/bodyArt.js')
  let n = 0
  const store = new LocalRecordsStore(new MemoryBackend(), { id: 't1', name: 'Dr Test' }, { now: () => new Date(), newId: () => `f-${++n}` })
  const man = await store.addPatient({ name: 'Omar', fileNumber: '', affectedSide: 'left', notes: '', figure: 'man' })
  assert.equal((await store.getPatient(man.id)).figure, 'man')
  const old = await store.addPatient({ name: 'Old record', fileNumber: '', affectedSide: 'right', notes: '' })
  assert.equal(figureOf(await store.getPatient(old.id)), 'woman')
  await assert.rejects(store.addPatient({ name: 'X', fileNumber: '', affectedSide: 'right', notes: '', figure: 'robot' }), InvalidInputError)
  const art = figureArt('man', true, '/rom-mvp/')
  assert.equal(art.src, '/rom-mvp/bodies/man-shirt-front-160.png')
  assert.ok(art.points['right.shoulder'][0] < 0.5, "the person's right side is on the viewer's left")
})
