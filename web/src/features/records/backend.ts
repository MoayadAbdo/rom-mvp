import type { Measurement, Patient, Session } from './types'

/** The tables and the row each holds. */
export interface Tables {
  patients: Patient
  sessions: Session
  measurements: Measurement
}
export type TableName = keyof Tables

/** Indexes each table can be searched by. */
export const INDEXES = {
  patients: ['ownerId'],
  sessions: ['patientId'],
  measurements: ['patientId', 'sessionId'],
} as const satisfies { [T in TableName]: readonly (keyof Tables[T])[] }

export type IndexOf<T extends TableName> = (typeof INDEXES)[T][number]

export type Change =
  | { [T in TableName]: { put: T; row: Tables[T] } }[TableName]
  | { delete: TableName; id: string }

/**
 * Where rows live (IndexedDB in the browser, memory in tests). No rules here: ownership and
 * checks are in LocalRecordsStore, which works the same on top of any backend.
 */
export interface RecordsBackend {
  get<T extends TableName>(table: T, id: string): Promise<Tables[T] | undefined>
  find<T extends TableName>(table: T, index: IndexOf<T>, value: string): Promise<Tables[T][]>
  /** All changes are written, or none. */
  write(changes: Change[]): Promise<void>
}
