import { INDEXES, type Change, type IndexOf, type RecordsBackend, type TableName, type Tables } from './backend'

const VERSION = 1

const done = <T>(request: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })

function open(name: string): Promise<IDBDatabase> {
  const request = indexedDB.open(name, VERSION)
  request.onupgradeneeded = () => {
    const db = request.result
    for (const [table, indexes] of Object.entries(INDEXES)) {
      if (db.objectStoreNames.contains(table)) continue
      const store = db.createObjectStore(table, { keyPath: 'id' })
      for (const index of indexes) store.createIndex(index, index)
    }
  }
  return done(request)
}

/** Keeps rows in this browser's IndexedDB: nothing leaves the device. */
export class IndexedDbBackend implements RecordsBackend {
  private readonly db: Promise<IDBDatabase>

  constructor(name = 'rom-records') {
    this.db = open(name)
  }

  async get<T extends TableName>(table: T, id: string): Promise<Tables[T] | undefined> {
    const db = await this.db
    return done(db.transaction(table).objectStore(table).get(id))
  }

  async find<T extends TableName>(table: T, index: IndexOf<T>, value: string): Promise<Tables[T][]> {
    const db = await this.db
    return done(db.transaction(table).objectStore(table).index(index).getAll(value))
  }

  async write(changes: Change[]): Promise<void> {
    if (changes.length === 0) return
    const db = await this.db
    const tables = [...new Set(changes.map((c) => ('put' in c ? c.put : c.delete)))]
    const tx = db.transaction(tables, 'readwrite')
    for (const change of changes) {
      if ('put' in change) tx.objectStore(change.put).put(change.row)
      else tx.objectStore(change.delete).delete(change.id)
    }
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
      tx.onabort = () => reject(tx.error ?? new Error('Saving was cancelled'))
    })
  }
}
