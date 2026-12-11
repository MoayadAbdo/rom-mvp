// Visual review page for the records screens, with made-up records kept in memory (nothing saved).
// Address after # as in the app (#/patients, #/patients/rana/session …); "latest" as a session id
// opens Rana's newest session; ?out shows the sign-in; ?empty has no patients.
import { createRoot } from 'react-dom/client'
import { useRoute } from '../src/app/navigation'
import { RecordsApp, type RecordsDeps } from '../src/app/RecordsApp'
import { DemoAuth } from '../src/features/auth/DemoAuth'
import { addDemoPatients } from '../src/features/records/demoData'
import { LocalRecordsStore } from '../src/features/records/LocalRecordsStore'
import { MemoryBackend } from '../src/features/records/MemoryBackend'
import { MOVEMENTS } from '../src/features/movements/catalog'
import type { JointId } from '../src/features/movements/joints'
import type { MovementId } from '../src/features/movements/types'
import type { AffectedSide, RomType, Therapist } from '../src/features/records/types'
import '../src/index.css'
import '../src/records.css'
import { RANA_ROWS } from './ranaRecord'
import '../src/golden.css'
import '../src/palette-navy.css'
import '../src/palette-deep.css'
import '../src/palette-sky.css'
import '../src/palette-teal.css'
import '../src/body-silhouette.css'
import { readSwitches, switchClasses } from '../src/features/display/displaySwitches'

document.documentElement.classList.add(...switchClasses(readSwitches(location.search)))

type Pair = [number | null, number | null]
type Visit = { on: string; joints: Partial<Record<JointId, Partial<Record<MovementId, { left?: Pair; right?: Pair }>>>>; romType?: RomType }

const onRight = (right: Pair, left?: Pair) => ({ right, ...(left ? { left } : {}) })
const onLeft = (left: Pair, right?: Pair) => ({ left, ...(right ? { right } : {}) })

// Rana: right wrist fracture, every visit 23 Oct to 9 Dec, the left side once (shared with patient.html).
const RANA: Visit[] = RANA_ROWS.map(([on, elbow, sup, pro, flex, ext, uln, rad], i) => {
  const first = i === 0
  return {
    on: on as string,
    joints: {
      elbow: { 'elbow-flexion': onRight(elbow as Pair, first ? [0, 146] : undefined) },
      forearm: {
        'forearm-supination': onRight([0, sup as number], first ? [0, 85] : undefined),
        'forearm-pronation': onRight([0, pro as number], first ? [0, 80] : undefined),
      },
      wrist: {
        'wrist-flexion': onRight([0, flex as number], first ? [0, 78] : undefined),
        'wrist-extension': onRight([0, ext as number], first ? [0, 70] : undefined),
        'wrist-ulnar-deviation': onRight([0, uln as number], first ? [0, 31] : undefined),
        'wrist-radial-deviation': onRight([0, rad as number], first ? [0, 21] : undefined),
      },
    },
  }
})

const PEOPLE: { id: string; name: string; fileNumber: string; affectedSide: AffectedSide; notes: string; visits: Visit[] }[] = [
  {
    id: 'rana',
    name: 'Rana K. (example)',
    fileNumber: 'DEMO-1042',
    affectedSide: 'right',
    notes: 'Right wrist fracture (distal radius), cast off 3 weeks ago.',
    visits: RANA,
  },
  {
    id: 'omar',
    name: 'Omar S. (example)',
    fileNumber: 'DEMO-1057',
    affectedSide: 'left',
    notes: 'Left elbow fracture.',
    visits: [
      { on: '2026-11-14', joints: { elbow: { 'elbow-flexion': onLeft([18, 104], [0, 146]) } } },
      { on: '2026-11-28', joints: { elbow: { 'elbow-flexion': onLeft([12, 118]) } } },
    ],
  },
  {
    id: 'huda',
    name: 'Huda M. (example)',
    fileNumber: 'DEMO-1063',
    affectedSide: 'both',
    notes: 'Stiffness in both shoulders.',
    visits: [
      { on: '2026-11-02', joints: { shoulder: { 'shoulder-flexion': { left: [2, 150], right: [1, 160] } } } },
      { on: '2026-11-16', joints: { shoulder: { 'shoulder-flexion': { left: [2, 158], right: [1, 166] } } } },
      { on: '2026-11-30', joints: { shoulder: { 'shoulder-flexion': { left: [1, 171], right: [0, 174] } } } },
    ],
  },
  {
    id: 'yousef',
    name: 'Yousef A. (example)',
    fileNumber: 'DEMO-1071',
    affectedSide: 'right',
    notes: 'Right shoulder, after surgery.',
    visits: [
      {
        on: '2026-11-25',
        joints: {
          shoulder: {
            'shoulder-flexion': onRight([4, 118]),
            'shoulder-abduction': onRight([3, 96]),
            'shoulder-external-rotation': onRight([0, 52]),
            'shoulder-internal-rotation': onRight([0, 66]),
          },
        },
      },
    ],
  },
  { id: 'karim', name: 'Karim D. (example)', fileNumber: '', affectedSide: 'unknown', notes: 'First visit next week.', visits: [] },
]

async function seed(backend: MemoryBackend, therapist: Therapist) {
  let clock = new Date('2026-10-01T09:00:00')
  for (const { id, visits, ...input } of PEOPLE) {
    let n = 0
    const store = new LocalRecordsStore(backend, therapist, { now: () => clock, newId: () => (n++ === 0 ? id : `${id}-${n}`) })
    clock = new Date('2026-10-01T09:00:00')
    await store.addPatient(input)
    for (const visit of visits) {
      let minute = 0
      for (const [joint, movements] of Object.entries(visit.joints)) {
        clock = new Date(`${visit.on}T10:${String(10 + minute).padStart(2, '0')}:00`)
        minute += 6
        const readings = Object.entries(movements ?? {}).flatMap(([movement, sides]) =>
          Object.entries(sides ?? {}).map(([side, [start, end]]) => ({
            movement: movement as MovementId,
            side: side as 'left' | 'right',
            start,
            end,
            normal: MOVEMENTS[movement as MovementId].normal,
            method: { model: 'harness' },
          })),
        )
        await store.saveSession(id, { romType: visit.romType ?? 'AROM', joint: joint as JointId, notes: '' }, readings)
      }
    }
  }
}

function memoryStorage() {
  const rows = new Map<string, string>()
  return { getItem: (k: string) => rows.get(k) ?? null, setItem: (k: string, v: string) => void rows.set(k, v), removeItem: (k: string) => void rows.delete(k) }
}

async function start() {
  const q = new URLSearchParams(location.search)
  const backend = new MemoryBackend()
  const auth = new DemoAuth(memoryStorage(), () => 'lina')
  const therapist = await auth.signIn(q.get('name') ?? 'Lina H. (example)')
  if (!q.has('empty')) await seed(backend, therapist)
  if (q.has('out')) await auth.signOut()
  if (location.hash.includes('/latest')) {
    const store = new LocalRecordsStore(backend, therapist)
    const [newest] = await store.listSessions('rana')
    location.hash = location.hash.replace('/latest', `/${newest.id}`)
  }
  const deps: RecordsDeps = {
    auth,
    openStore: (t) => new LocalRecordsStore(backend, t),
    addDemoPatients: (t) => addDemoPatients(backend, t),
  }
  function Page() {
    const route = useRoute()
    return <RecordsApp deps={deps} route={route} />
  }
  createRoot(document.getElementById('root')!).render(<Page />)
}

void start()
