import { createContext, useContext } from 'react'
import type { RecordsStore } from '../features/records/RecordsStore'

export interface Records {
  store: RecordsStore
  /** True with the on-device demo sign-in. */
  isDemo: boolean
  signOut(): void
  /** Adds the made-up patients (demo only). */
  addDemoPatients(): Promise<void>
}

export const RecordsContext = createContext<Records | null>(null)

/** The signed-in therapist's records. Only used inside RecordsApp, after sign-in. */
export function useRecords(): Records {
  const records = useContext(RecordsContext)
  if (!records) throw new Error('useRecords is only available after sign-in')
  return records
}
