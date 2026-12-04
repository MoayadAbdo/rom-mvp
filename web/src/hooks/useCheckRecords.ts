import { useCallback, useState } from 'react'
import { clearRecords, loadRecords, saveRecords, type CheckRecord } from '../features/check/checkRecords'

/** Check mode's saved reading pairs, kept in this browser only (localStorage). */
export function useCheckRecords() {
  const [records, setRecords] = useState<CheckRecord[]>(() => loadRecords(localStorage))

  const add = useCallback((more: CheckRecord[]) => {
    setRecords((list) => {
      const next = [...list, ...more]
      saveRecords(localStorage, next)
      return next
    })
  }, [])

  const remove = useCallback((id: string) => {
    setRecords((list) => {
      const next = list.filter((r) => r.id !== id)
      saveRecords(localStorage, next)
      return next
    })
  }, [])

  const clear = useCallback(() => {
    clearRecords(localStorage)
    setRecords([])
  }, [])

  return { records, add, remove, clear }
}
