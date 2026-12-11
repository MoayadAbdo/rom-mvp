import { useEffect, useRef, useState } from 'react'
import { pendingRemoval } from '../../features/records/pendingRemoval'
import type { Patient } from '../../features/records/types'

const TIMERS = { set: (run: () => void, ms: number) => window.setTimeout(run, ms), clear: (h: unknown) => window.clearTimeout(h as number) }

/**
 * Removing a patient from the list: ask first, then hide the row and wait a few seconds so it can be
 * undone; the delete runs when the time is up, or at once when the list is left.
 */
export function usePatientRemoval(remove: (id: string) => Promise<void>, reload: () => void) {
  const [asking, setAsking] = useState<string | null>(null)
  const [kept, setKept] = useState<string | null>(null)
  const [waiting, setWaiting] = useState<Patient | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const done = useRef<(id: string, ok: boolean) => void>(() => {})
  done.current = (id, ok) => {
    setWaiting((w) => (w?.id === id ? null : w))
    if (!ok) setProblem('failed')
    reload()
  }
  const [pending] = useState(() => pendingRemoval(remove, (id, ok) => done.current(id, ok), TIMERS))
  useEffect(() => {
    const leave = () => void pending.flush()
    window.addEventListener('pagehide', leave)
    return () => {
      window.removeEventListener('pagehide', leave)
      leave()
    }
  }, [pending])
  return {
    asking,
    kept,
    /** The patient whose removal can still be undone. */
    waiting,
    problem,
    ask(id: string) {
      setProblem(null)
      setKept(null)
      setAsking(id)
    },
    keep() {
      setKept(asking)
      setAsking(null)
    },
    async confirm(p: Patient) {
      setAsking(null)
      setWaiting(p)
      await pending.schedule(p.id)
    },
    undo() {
      const id = pending.undo()
      if (id) setKept(id)
      setWaiting(null)
    },
  }
}
