import { currentReadings } from '../features/records/earlierTries'
import type { Measurement, Patient, Session } from '../features/records/types'
import { useRecords } from './RecordsContext'
import { useLoad } from './useLoad'

export interface PatientRecord {
  patient: Patient
  sessions: Session[]
  /** The readings summaries use: a joint measured again in a visit counts only its newest try. */
  measurements: Measurement[]
  /** Every saved reading, earlier tries too, for a visit's details. */
  allMeasurements: Measurement[]
}

/** A patient with all their sessions and readings; data is null if the patient isn't this therapist's. */
export function usePatientRecord(patientId: string) {
  const { store } = useRecords()
  return useLoad<PatientRecord | null>(async () => {
    const patient = await store.getPatient(patientId)
    if (!patient) return null
    const [sessions, allMeasurements] = await Promise.all([store.listSessions(patientId), store.listMeasurements(patientId)])
    return { patient, sessions, measurements: currentReadings(sessions, allMeasurements), allMeasurements }
  }, patientId)
}
