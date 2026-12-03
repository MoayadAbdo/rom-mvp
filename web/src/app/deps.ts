import { DemoAuth } from '../features/auth/DemoAuth'
import { addDemoPatients } from '../features/records/demoData'
import { IndexedDbBackend } from '../features/records/IndexedDbBackend'
import { LocalRecordsStore } from '../features/records/LocalRecordsStore'
import { MemoryBackend } from '../features/records/MemoryBackend'
import type { RecordsDeps } from './RecordsApp'

/**
 * Everything stays in this browser. A real backend would replace the backend and store here,
 * and a hosted sign-in would replace DemoAuth; the screens don't change.
 */
export function onDeviceDeps(): RecordsDeps {
  const backend = typeof indexedDB === 'undefined' ? new MemoryBackend() : new IndexedDbBackend()
  return {
    auth: new DemoAuth(localStorage),
    openStore: (therapist) => new LocalRecordsStore(backend, therapist),
    addDemoPatients: (therapist) => addDemoPatients(backend, therapist),
  }
}
