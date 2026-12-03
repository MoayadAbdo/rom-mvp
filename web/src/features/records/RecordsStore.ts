import type {
  Measurement,
  MeasurementChange,
  Patient,
  PatientInput,
  ReadingInput,
  SavedSession,
  Session,
  SessionInput,
  Therapist,
} from './types'

/**
 * Patients, sessions and measurements for the signed-in therapist only.
 * Screens use this and nothing else, so the on-device store can be swapped for a real backend.
 * Records of other therapists act as if they don't exist.
 */
export interface RecordsStore {
  readonly therapist: Therapist
  /** By name. */
  listPatients(): Promise<Patient[]>
  getPatient(id: string): Promise<Patient | null>
  addPatient(input: PatientInput): Promise<Patient>
  updatePatient(id: string, input: PatientInput): Promise<Patient>
  /** Removes the patient with all their sessions and measurements. */
  deletePatient(id: string): Promise<void>
  /** Newest first. */
  listSessions(patientId: string): Promise<Session[]>
  /** Oldest first. */
  listMeasurements(patientId: string): Promise<Measurement[]>
  /** Saves a session and its readings together; limitation flags come from the app's rule. */
  saveSession(patientId: string, session: SessionInput, readings: ReadingInput[]): Promise<SavedSession>
  updateMeasurement(id: string, change: MeasurementChange): Promise<Measurement>
  updateSessionNotes(id: string, notes: string): Promise<Session>
  deleteSession(id: string): Promise<void>
}

/** Missing, or belongs to another therapist (the two look the same on purpose). */
export class NotFoundError extends Error {
  constructor(what: string) {
    super(`${what} not found`)
    this.name = 'NotFoundError'
  }
}

/** A field the screens should point at, e.g. { field: 'name', problem: 'required' }. */
export class InvalidInputError extends Error {
  constructor(
    readonly field: string,
    readonly problem: 'required' | 'tooLong' | 'notAllowed',
  ) {
    super(`${field}: ${problem}`)
    this.name = 'InvalidInputError'
  }
}
