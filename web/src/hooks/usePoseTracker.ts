import { useEffect, useState } from 'react'
import type { EngineName } from '../config'
import { createPoseTracker } from '../vision/createPoseTracker'
import type { PoseTracker } from '../vision/PoseTracker'

/** Loads the chosen model, and closes the old one when the choice changes. */
export function usePoseTracker(engine: EngineName) {
  const [tracker, setTracker] = useState<PoseTracker | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [progress, setProgress] = useState<number | null>(null)

  useEffect(() => {
    let cancelled = false
    let created: PoseTracker | null = null
    setTracker(null)
    setError(null)
    setProgress(null)
    createPoseTracker(engine, (p) => !cancelled && setProgress(p))
      .then((t) => {
        if (cancelled) return t.dispose()
        created = t
        setTracker(t)
      })
      .catch((e) => !cancelled && setError(`Model failed to load: ${String(e)}`))
    return () => {
      cancelled = true
      created?.dispose()
    }
  }, [engine])

  return { tracker, error, progress }
}
