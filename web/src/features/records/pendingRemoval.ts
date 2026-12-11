/**
 * Removing a patient waits a few seconds so it can be undone: the row goes at once, the delete runs
 * when the time is up, or at once when the page is left. Timers are passed in so tests can drive them.
 */
export interface Timers {
  set(run: () => void, ms: number): unknown
  clear(handle: unknown): void
}

export const UNDO_SECONDS = 8

export function pendingRemoval(remove: (id: string) => Promise<void>, onDone: (id: string, ok: boolean) => void, timers: Timers, ms = UNDO_SECONDS * 1000) {
  let pending: { id: string; handle: unknown } | null = null
  const commit = async () => {
    if (!pending) return
    const { id, handle } = pending
    pending = null
    timers.clear(handle)
    try {
      await remove(id)
      onDone(id, true)
    } catch {
      onDone(id, false)
    }
  }
  return {
    /** Starts the wait for this patient; one already waiting is removed first. */
    async schedule(id: string) {
      await commit()
      pending = { id, handle: timers.set(() => void commit(), ms) }
    },
    /** Keeps the patient: nothing is deleted. */
    undo(): string | null {
      if (!pending) return null
      const { id, handle } = pending
      timers.clear(handle)
      pending = null
      return id
    },
    /** Deletes now (the page is being left). */
    flush: commit,
    waiting: () => pending?.id ?? null,
  }
}
