import { useCallback, useEffect, useRef, useState } from 'react'

export interface Loaded<T> {
  data: T | undefined
  error: unknown
  reload(): void
}

/** Loads data for a screen, again whenever `key` changes or reload() is called. */
export function useLoad<T>(load: () => Promise<T>, key: string): Loaded<T> {
  const [state, setState] = useState<{ data?: T; error?: unknown; for?: string }>({})
  const [version, setVersion] = useState(0)
  const latest = useRef(load)
  latest.current = load

  useEffect(() => {
    let current = true
    latest.current().then(
      (data) => current && setState({ data, for: key }),
      (error: unknown) => current && setState({ error, for: key }),
    )
    return () => {
      current = false
    }
  }, [key, version])

  const reload = useCallback(() => setVersion((v) => v + 1), [])
  // Data loaded for another key is not shown while the new one loads.
  return state.for === key ? { data: state.data, error: state.error, reload } : { data: undefined, error: undefined, reload }
}
