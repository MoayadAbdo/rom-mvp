// The patient page with made-up records kept in memory, for screenshots and checks.
// ?p=rana (default, as in the design), left (left side affected, both sides at every visit),
// many (nine visits), empty (no readings). ?joint=wrist opens a joint (the phone's card).
// ?hover=wrist-flexion puts the pointer on a row; ?dir=rtl lays the page out right to left.
import { createRoot } from 'react-dom/client'
import '../src/index.css'
import '../src/records.css'
import { RecordsContext } from '../src/app/RecordsContext'
import { TopBar } from '../src/components/records/TopBar'
import type { Side } from '../src/features/body/side'
import { MOVEMENTS } from '../src/features/movements/catalog'
import type { JointId } from '../src/features/movements/joints'
import type { MovementId } from '../src/features/movements/types'
import { LocalRecordsStore } from '../src/features/records/LocalRecordsStore'
import { MemoryBackend } from '../src/features/records/MemoryBackend'
import type { PatientInput, RomType } from '../src/features/records/types'
import { PatientProfile } from '../src/screens/PatientProfile'
import { RANA_LEFT, RANA_ROWS } from './ranaRecord'
import '../src/golden.css'
import '../src/palette-navy.css'
import '../src/palette-deep.css'
import '../src/palette-sky.css'
import '../src/palette-teal.css'
import '../src/body-silhouette.css'
import { readSwitches, switchClasses } from '../src/features/display/displaySwitches'

document.documentElement.classList.add(...switchClasses(readSwitches(location.search)))

type Reading = [number, number]
interface Visit {
  day: string
  romType?: RomType
  joint: JointId
  readings: Partial<Record<MovementId, Partial<Record<Side, Reading>>>>
}

const DAYS = ['2026-10-23', '2026-11-06', '2026-11-20', '2026-12-01']
/** Rana as on records.html: the same visits and numbers, so the review pages agree. */
const rana = (): Visit[] =>
  RANA_ROWS.flatMap(([day, elbow, sup, pro, flex, ext, uln, rad], i) => {
    const left = (m: keyof typeof RANA_LEFT) => (i === 0 ? { left: [...RANA_LEFT[m]] as Reading } : {})
    return [
      { day, joint: 'elbow' as JointId, readings: { 'elbow-flexion': { right: elbow, ...left('elbow-flexion') } } },
      { day, joint: 'forearm' as JointId, readings: { 'forearm-supination': { right: [0, sup] as Reading, ...left('forearm-supination') }, 'forearm-pronation': { right: [0, pro] as Reading, ...left('forearm-pronation') } } },
      {
        day,
        joint: 'wrist' as JointId,
        readings: {
          'wrist-flexion': { right: [0, flex] as Reading, ...left('wrist-flexion') },
          'wrist-extension': { right: [0, ext] as Reading, ...left('wrist-extension') },
          'wrist-ulnar-deviation': { right: [0, uln] as Reading, ...left('wrist-ulnar-deviation') },
          'wrist-radial-deviation': { right: [0, rad] as Reading, ...left('wrist-radial-deviation') },
        },
      },
    ]
  })

/** ?p=rana-hand: the older Rana with finger joints and one PROM visit, for the hand rows. Right side at each visit, the left once. */
const ranaHand = (): Visit[] => {
  const right: Partial<Record<MovementId, Reading[]>> = {
    'elbow-flexion': [[22, 96], [15, 111], [10, 123], [8, 131]],
    'forearm-supination': [[0, 30], [0, 41], [0, 54], [0, 62]],
    'forearm-pronation': [[0, 48], [0, 57], [0, 66], [0, 70]],
    'wrist-flexion': [[0, 30], [0, 38], [0, 45], [0, 52]],
    'wrist-extension': [[0, 25], [0, 34], [0, 42], [0, 48]],
    'wrist-ulnar-deviation': [[0, 8], [0, 12], [0, 15], [0, 18]],
    'wrist-radial-deviation': [[0, 5], [0, 8], [0, 10], [0, 12]],
  }
  const left: Partial<Record<MovementId, Reading>> = {
    'elbow-flexion': [0, 146],
    'forearm-supination': [0, 85],
    'forearm-pronation': [0, 80],
    'wrist-flexion': [0, 78],
    'wrist-extension': [0, 70],
    'wrist-ulnar-deviation': [0, 31],
    'wrist-radial-deviation': [0, 21],
  }
  const jointOf = (m: string): JointId => (m.startsWith('elbow') ? 'elbow' : m.startsWith('forearm') ? 'forearm' : 'wrist')
  const visits: Visit[] = []
  DAYS.forEach((day, i) => {
    for (const joint of ['elbow', 'forearm', 'wrist'] as JointId[]) {
      const readings: Visit['readings'] = {}
      for (const [m, values] of Object.entries(right) as [MovementId, Reading[]][]) {
        if (jointOf(m) !== joint) continue
        readings[m] = { right: values[i], ...(i === 0 ? { left: left[m] } : {}) }
      }
      visits.push({ day, joint, readings })
    }
  })
  visits.push({ day: DAYS[2], joint: 'fingers', readings: { 'index-mp': { right: [0, 62] }, 'little-pip': { right: [10, 74] } } })
  visits.push({ day: DAYS[3], joint: 'fingers', readings: { 'index-mp': { right: [0, 74] }, 'little-pip': { right: [6, 84] } } })
  visits.push({ day: DAYS[1], romType: 'PROM', joint: 'elbow', readings: { 'elbow-flexion': { right: [5, 128], left: [0, 148] } } })
  return visits
}

const leftSide = (): Visit[] =>
  [
    ['2026-11-04', 92, 78, 170],
    ['2026-11-18', 114, 97, 172],
    ['2026-12-02', 133, 112, 171],
  ].map(([day, flex, abd, other]) => ({
    day: day as string,
    joint: 'shoulder' as JointId,
    readings: {
      'shoulder-flexion': { left: [2, flex as number], right: [1, other as number] },
      'shoulder-abduction': { left: [3, abd as number], right: [2, 168] },
    },
  }))

const many = (): Visit[] =>
  Array.from({ length: 9 }, (_, i) => ({
    day: new Date(Date.UTC(2026, 8, 1 + i * 10)).toISOString().slice(0, 10),
    joint: 'wrist' as JointId,
    readings: {
      'wrist-flexion': { right: [0, 20 + i * 6] as Reading },
      'wrist-extension': { right: [0, 18 + i * 5] as Reading },
      ...(i === 0 ? { 'wrist-ulnar-deviation': { right: [0, 14] as Reading, left: [0, 30] as Reading } } : {}),
    },
  }))

const PATIENTS: Record<string, { input: PatientInput; visits: () => Visit[] }> = {
  rana: {
    input: { name: 'Rana K. (example)', fileNumber: 'DEMO-1042', affectedSide: 'right', notes: 'Right wrist fracture (distal radius), cast off 3 weeks ago.' },
    visits: rana,
  },
  'rana-hand': { input: { name: 'Rana K. (example)', fileNumber: 'DEMO-1042', affectedSide: 'right', notes: 'Right wrist fracture (distal radius), cast off 3 weeks ago.' }, visits: ranaHand },
  left: { input: { name: 'Yousef A. (example)', fileNumber: 'DEMO-1071', affectedSide: 'left', notes: 'Left shoulder, after surgery.' }, visits: leftSide },
  many: { input: { name: 'Huda M. (example)', fileNumber: 'DEMO-3307', affectedSide: 'unknown', notes: 'Stiff right wrist.' }, visits: many },
  empty: { input: { name: 'Karim D. (example)', fileNumber: '', affectedSide: 'unknown', notes: 'First visit next week.' }, visits: () => [] },
}

async function main() {
  const q = new URLSearchParams(location.search)
  if (q.get('dir') === 'rtl') document.documentElement.dir = 'rtl'
  const which = PATIENTS[q.get('p') ?? 'rana'] ?? PATIENTS.rana
  let clock = new Date('2026-10-01T09:00:00')
  let n = 0
  const store = new LocalRecordsStore(new MemoryBackend(), { id: 'harness', name: 'OT Lina H. (example)' }, { now: () => clock, newId: () => `id-${++n}` })
  const patient = await store.addPatient(which.input)
  for (const [i, v] of which.visits().entries()) {
    clock = new Date(`${v.day}T10:${String(i % 60).padStart(2, '0')}:00`)
    const readings = Object.entries(v.readings).flatMap(([movement, sides]) =>
      Object.entries(sides ?? {}).map(([side, [start, end]]) => ({
        movement: movement as MovementId,
        side: side as Side,
        start,
        end,
        normal: MOVEMENTS[movement as MovementId].normal,
        method: { model: 'harness' },
      })),
    )
    await store.saveSession(patient.id, { romType: v.romType ?? 'AROM', joint: v.joint, notes: '' }, readings)
  }
  const joint = q.get('joint')
  location.hash = `#/patients/${patient.id}${joint ? `?joint=${joint}` : ''}`
  const records = { store, isDemo: true, signOut: () => {}, addDemoPatients: async () => {} }
  createRoot(document.getElementById('root')!).render(
    <RecordsContext.Provider value={records}>
      <TopBar name={store.therapist.name} onSignOut={() => {}} />
      <PatientProfile patientId={patient.id} />
    </RecordsContext.Provider>,
  )
  const hover = q.get('hover')
  if (hover) {
    setTimeout(() => {
      document.querySelector(`tr[data-movement="${hover}"]`)?.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, relatedTarget: document.body }))
    }, 400)
  }
}

void main()
