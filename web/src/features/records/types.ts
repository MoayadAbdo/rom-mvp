import type { BodyFigure } from './bodyArt'
import type { Side } from '../body/side'
import type { JointId } from '../movements/joints'
import type { MovementId, WristSetup } from '../movements/types'

/** Active, passive, or active-assisted range of motion. */
export type RomType = 'AROM' | 'PROM' | 'AAROM'
export const ROM_TYPES: RomType[] = ['AROM', 'PROM', 'AAROM']

/** The side the condition affects, as noted by the therapist. */
export type AffectedSide = Side | 'both' | 'unknown'

/** The signed-in therapist. The id comes from the sign-in provider, never from the screens. */
export interface Therapist {
  id: string
  name: string
}

export interface NormalRange {
  start: number
  end: number
  source: string
  /** How far the start may sit past the normal start before it counts as limited; the default margin when missing. */
  startTolerance?: number
}

export interface Patient {
  id: string
  ownerId: string
  /** Name or a clinic code; a code keeps the record less identifying. */
  name: string
  /** Clinic file number, optional. */
  fileNumber: string
  affectedSide: AffectedSide
  /** Condition and anything to remember, in the therapist's words. */
  notes: string
  createdAt: string
  updatedAt: string
  /** When the last session was saved, for the patient list. */
  lastSessionAt: string | null
  /** Which body picture their map shows (older records: none, shown as 'woman'). */
  figure?: BodyFigure
}

export type PatientInput = Pick<Patient, 'name' | 'fileNumber' | 'affectedSide' | 'notes' | 'figure'>

/** The visit a joint's session was saved in, as soon as that joint was done. */
export interface VisitPlan {
  id: string
  /** Every joint planned for the visit. */
  joints: JointId[]
  /**
   * Set by the store: true on every session of the visit once each planned joint is saved, so deleting
   * a joint later changes nothing. Records-v4 sessions have none and are judged by their joints.
   */
  finished?: boolean
}

/** One sitting: one ROM type and one joint, with a reading per movement and side. */
export interface Session {
  id: string
  ownerId: string
  patientId: string
  romType: RomType
  joint: JointId
  takenAt: string
  notes: string
  /** Older records have none: they were saved when the whole visit was done. */
  visit?: VisitPlan
}

export type SessionInput = Pick<Session, 'romType' | 'joint' | 'notes' | 'visit'>

export interface Measurement {
  id: string
  ownerId: string
  patientId: string
  sessionId: string
  takenAt: string
  romType: RomType
  movement: MovementId
  side: Side
  /** Held readings in degrees; null = the step was skipped. */
  start: number | null
  end: number | null
  /** The normal range shown when it was measured (kept, so old records don't change). */
  normal: NormalRange | null
  /** null = can't tell (no normal value, or not measured). */
  limited: boolean | null
  /** Who set the flag: the app's rule, or the therapist. */
  limitSetBy: 'app' | 'therapist'
  note: string
  /** How it was measured, so readings taken different ways aren't mixed up later. */
  method: { model: string; wristSetup?: WristSetup }
}

/** One movement and side as it comes out of the measuring screen. */
export type ReadingInput = Pick<Measurement, 'movement' | 'side' | 'start' | 'end' | 'normal' | 'method'>

/** What the therapist may change after saving. */
export type MeasurementChange = Partial<Pick<Measurement, 'limited' | 'note'>>

export interface SavedSession {
  session: Session
  measurements: Measurement[]
}
