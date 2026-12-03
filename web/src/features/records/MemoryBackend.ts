import type { Change, IndexOf, RecordsBackend, TableName, Tables } from './backend'

type Store = { [T in TableName]: Map<string, Tables[T]> }

const empty = (): Store => ({ patients: new Map(), sessions: new Map(), measurements: new Map() })
const copy = <T>(row: T): T => structuredClone(row)

/** Keeps rows in memory: for tests, and when the browser has no IndexedDB. */
export class MemoryBackend implements RecordsBackend {
  private rows = empty()

  async get<T extends TableName>(table: T, id: string): Promise<Tables[T] | undefined> {
    const row = (this.rows[table] as Map<string, Tables[T]>).get(id)
    return row && copy(row)
  }

  async find<T extends TableName>(table: T, index: IndexOf<T>, value: string): Promise<Tables[T][]> {
    const all = [...(this.rows[table] as Map<string, Tables[T]>).values()]
    return all.filter((row) => row[index as keyof Tables[T]] === value).map(copy)
  }

  async write(changes: Change[]): Promise<void> {
    // Apply to a copy and swap it in, so a failing change leaves nothing half-written.
    const next = empty()
    for (const table of Object.keys(next) as TableName[]) {
      for (const [id, row] of this.rows[table]) (next[table] as Map<string, unknown>).set(id, row)
    }
    for (const change of changes) {
      if ('put' in change) (next[change.put] as Map<string, unknown>).set(change.row.id, copy(change.row))
      else next[change.delete].delete(change.id)
    }
    this.rows = next
  }
}
