import type { Side } from '../body/side'
import { MOVEMENTS } from '../movements/catalog'
import type { JointId } from '../movements/joints'
import type { MovementId } from '../movements/types'
import type { RecordsBackend } from './backend'
import { LocalRecordsStore } from './LocalRecordsStore'
import type { PatientInput, RomType, Therapist } from './types'

// Made-up people for trying the app. Every surname and file number says it's not real.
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

const elbow = (daysAgo: number, right: [number, number]): DemoSession => ({
  daysAgo,
  romType: 'AROM',
  joint: 'elbow',
  readings: { 'elbow-flexion': { left: [0, 146], right } },
})

const shoulder = (daysAgo: number, romType: RomType, flexion: number, abduction: number): DemoSession => ({
  daysAgo,
  romType,
  joint: 'shoulder',
  readings: {
    'shoulder-flexion': { left: [2, flexion], right: [1, 171] },
    'shoulder-abduction': { left: [3, abduction], right: [2, 168] },
  },
})

export const DEMO_PATIENTS: DemoPatient[] = [
  {
    name: 'Rana Example',
    fileNumber: 'DEMO-1042',
    affectedSide: 'right',
    notes: 'Made-up patient. Right distal radius fracture, cast off 3 weeks ago. Stiff elbow and wrist.',
    sessions: [
      elbow(41, [24, 96]),
      elbow(27, [17, 111]),
      elbow(13, [12, 123]),
      elbow(2, [8, 131]),
      {
        daysAgo: 2,
        romType: 'AROM',
        joint: 'wrist',
        readings: {
          'wrist-ulnar-deviation': { left: [0, 31], right: [0, 18] },
          'wrist-radial-deviation': { left: [0, 21], right: [0, 12] },
        },
      },
    ],
  },
  {
    name: 'Yousef Sample',
    fileNumber: 'DEMO-2210',
    affectedSide: 'left',
    notes: 'Made-up patient. Burn scar over the left armpit, night splint.',
    sessions: [
      shoulder(35, 'AROM', 92, 78),
      shoulder(35, 'PROM', 118, 96),
      shoulder(21, 'AROM', 114, 97),
      shoulder(7, 'AROM', 133, 112),
      shoulder(7, 'PROM', 151, 128),
    ],
  },
  {
    name: 'Huda Test',
    fileNumber: 'DEMO-3307',
    affectedSide: 'both',
    notes: 'Made-up patient. Stiffness in both shoulders.',
    sessions: [
      {
        daysAgo: 9,
        romType: 'AROM',
        joint: 'shoulder',
        readings: {
          'shoulder-external-rotation': { left: [0, 52], right: [0, 61] },
          'shoulder-internal-rotation': { left: [0, 48], right: [0, 55] },
        },
      },
    ],
  },
  { name: 'Karim Demo', fileNumber: 'DEMO-4480', affectedSide: 'unknown', notes: 'Made-up patient. First visit next week.', sessions: [] },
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
