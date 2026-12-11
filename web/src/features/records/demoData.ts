import type { Side } from '../body/side'
import { MOVEMENTS } from '../movements/catalog'
import type { JointId } from '../movements/joints'
import type { MovementId } from '../movements/types'
import type { RecordsBackend } from './backend'
import { LocalRecordsStore } from './LocalRecordsStore'
import type { PatientInput, RomType, Therapist } from './types'

// Made-up people for trying the app, each with a few weeks of visits so the charts have a line to show.
interface DemoSession {
  daysAgo: number
  romType: RomType
  joint: JointId
  /** movement -> side -> [start, end] */
  readings: Partial<Record<MovementId, Partial<Record<Side, [number | null, number | null]>>>>
}

interface DemoPatient extends PatientInput {
  sessions: DemoSession[]
}

type Readings = DemoSession['readings']

const visit = (daysAgo: number, joint: JointId, readings: Readings, romType: RomType = 'AROM'): DemoSession => ({ daysAgo, romType, joint, readings })

/** The same joint at each visit: one reading per movement per visit, the other side added at the first visit only. */
function series(days: number[], joint: JointId, side: Side, ends: Partial<Record<MovementId, number[]>>, other: Partial<Record<MovementId, number>>, romType: RomType = 'AROM') {
  const otherSide: Side = side === 'right' ? 'left' : 'right'
  return days.map((daysAgo, i) => {
    const readings: Readings = {}
    for (const [movement, values] of Object.entries(ends) as [MovementId, number[]][]) {
      const first = i === 0 && other[movement] != null
      readings[movement] = { [side]: [0, values[i]], ...(first ? { [otherSide]: [0, other[movement]] } : {}) }
    }
    return visit(daysAgo, joint, readings, romType)
  })
}

const RANA_DAYS = [41, 27, 13, 2]
const YOUSEF_DAYS = [42, 35, 21, 14, 7]
const HUDA_DAYS = [30, 23, 16, 9]

export const DEMO_PATIENTS: DemoPatient[] = [
  {
    name: 'Rana Khalil', figure: 'woman',
    fileNumber: '1042',
    affectedSide: 'right',
    notes: 'Right distal radius fracture, cast off 6 weeks ago. Stiff elbow and wrist.',
    sessions: [
      ...RANA_DAYS.map((daysAgo, i) => visit(daysAgo, 'elbow', { 'elbow-flexion': { right: [[24, 17, 12, 8][i], [96, 111, 123, 131][i]], ...(i === 0 ? { left: [0, 146] } : {}) } })),
      ...series(RANA_DAYS, 'forearm', 'right', { 'forearm-supination': [30, 41, 54, 66], 'forearm-pronation': [45, 58, 66, 73] }, { 'forearm-supination': 85, 'forearm-pronation': 80 }),
      ...series(
        RANA_DAYS,
        'wrist',
        'right',
        { 'wrist-flexion': [30, 38, 45, 57], 'wrist-extension': [28, 36, 44, 51], 'wrist-ulnar-deviation': [10, 13, 16, 20], 'wrist-radial-deviation': [6, 9, 11, 13] },
        { 'wrist-flexion': 78, 'wrist-extension': 70, 'wrist-ulnar-deviation': 31, 'wrist-radial-deviation': 21 },
      ),
    ],
  },
  {
    name: 'Yousef Awad', figure: 'man',
    fileNumber: '2210',
    affectedSide: 'left',
    notes: 'Burn scar over the left armpit, night splint.',
    sessions: [
      ...series(YOUSEF_DAYS, 'shoulder', 'left', { 'shoulder-flexion': [80, 92, 114, 124, 133], 'shoulder-abduction': [65, 78, 97, 104, 112] }, { 'shoulder-flexion': 171, 'shoulder-abduction': 168 }),
      ...series([35, 21, 7], 'shoulder', 'left', { 'shoulder-flexion': [118, 138, 151], 'shoulder-abduction': [96, 115, 128] }, {}, 'PROM'),
    ],
  },
  {
    name: 'Huda Mansour', figure: 'woman',
    fileNumber: '3307',
    affectedSide: 'both',
    notes: 'Stiffness in both shoulders.',
    sessions: HUDA_DAYS.map((daysAgo, i) =>
      visit(daysAgo, 'shoulder', {
        'shoulder-external-rotation': { left: [0, [40, 44, 48, 52][i]], right: [0, [47, 53, 58, 61][i]] },
        'shoulder-internal-rotation': { left: [0, [36, 40, 45, 48][i]], right: [0, [42, 47, 51, 55][i]] },
      }),
    ),
  },
  { name: 'Karim Daoud', figure: 'man', fileNumber: '4480', affectedSide: 'unknown', notes: 'First visit next week.', sessions: [] },
]

const DAY = 24 * 60 * 60 * 1000

/** Adds the made-up patients for this therapist, with sessions spread over the last weeks. */
export async function addDemoPatients(backend: RecordsBackend, therapist: Therapist, now = new Date(), newId = () => crypto.randomUUID()) {
  let clock = now
  const store = new LocalRecordsStore(backend, therapist, { now: () => clock, newId })
  for (const { sessions, ...input } of DEMO_PATIENTS) {
    clock = new Date(now.getTime() - 50 * DAY)
    const patient = await store.addPatient(input)
    for (const [i, s] of [...sessions].sort((a, b) => b.daysAgo - a.daysAgo).entries()) {
      // Mid-morning, a few minutes apart, so sessions on the same day keep their order.
      clock = new Date(now.getTime() - s.daysAgo * DAY - 3 * 60 * 60 * 1000 + i * 15 * 60 * 1000)
      const readings = Object.entries(s.readings).flatMap(([movement, sides]) =>
        Object.entries(sides ?? {}).map(([side, [start, end]]) => ({
          movement: movement as MovementId,
          side: side as Side,
          start,
          end,
          normal: MOVEMENTS[movement as MovementId].normal,
          method: { model: 'demo' },
        })),
      )
      await store.saveSession(patient.id, { romType: s.romType, joint: s.joint, notes: '' }, readings)
    }
  }
}
