import assert from 'node:assert/strict'
import { test } from 'node:test'
import { addDemoPatients } from '../build-tests/features/records/demoData.js'
import { romTypesUsed } from '../build-tests/features/records/history.js'
import { patientLatest, sheetLatest } from '../build-tests/features/records/latestSummary.js'
import { LocalRecordsStore } from '../build-tests/features/records/LocalRecordsStore.js'
import { MemoryBackend } from '../build-tests/features/records/MemoryBackend.js'
import { buildSheet, sheetSide, sheetSummary } from '../build-tests/features/records/patientSheet.js'
import { lastVisitSummary } from '../build-tests/features/records/simpleView.js'

const ME = { id: 't1', name: 'Lina Haddad' }

async function demoRecords() {
  const backend = new MemoryBackend()
  let n = 0
  await addDemoPatients(backend, ME, new Date('2026-12-11T12:00:00Z'), () => `d-${++n}`)
  const store = new LocalRecordsStore(backend, ME)
  const patients = await store.listPatients()
  return Promise.all(patients.map(async (p) => ({ patient: p, measurements: await store.listMeasurements(p.id) })))
}

test('the patient list and the patient page give the same numbers for every demo patient', async () => {
  for (const { patient, measurements } of await demoRecords()) {
    const list = patientLatest(measurements, patient.affectedSide)
    const used = romTypesUsed(measurements)
    if (used.length === 0) {
      assert.equal(list, null, `${patient.name} has no readings`)
      continue
    }
    // The page opens on the first type measured, on the side it picks.
    const sheet = buildSheet(measurements, used[0], sheetSide(measurements, used[0], patient.affectedSide))
    const page = sheetLatest(sheet)
    assert.deepEqual(list, page, patient.name)
    // The full view's head line and the simple view's head line count the same.
    const full = sheetSummary(sheet)
    const simple = lastVisitSummary(sheet)
    assert.deepEqual([full.limited, full.measured], [page.limited, page.total], `${patient.name}: full view`)
    assert.deepEqual([simple.limited, simple.measured], [page.limited, page.total], `${patient.name}: simple view`)
  }
})

test('the summary counts one side only, never both sides’ readings', async () => {
  const records = await demoRecords()
  const both = records.find(({ measurements }) => new Set(measurements.map((m) => m.side)).size === 2)
  const s = patientLatest(both.measurements, both.patient.affectedSide)
  const sideReadings = new Set(both.measurements.filter((m) => m.side === s.side && m.romType === romTypesUsed(both.measurements)[0]).map((m) => m.movement))
  assert.equal(s.total, sideReadings.size)
})

test('as of an older day, later readings do not count', async () => {
  const { patient, measurements } = (await demoRecords()).find(({ measurements }) => measurements.length > 4)
  const days = [...new Set(measurements.map((m) => m.takenAt.slice(0, 10)))].sort()
  const first = patientLatest(measurements, patient.affectedSide, { asOf: days[0] })
  assert.ok(first.day <= days[0])
})
