import { useEffect, useState } from 'react'
import type { ModelName } from '../config'
import { createPoseTracker } from '../vision/createPoseTracker'
import type { PoseTracker } from '../vision/PoseTracker'

/** Loads the chosen model, and closes the old one when the choice changes. */
export function usePoseTracker(model: ModelName) {
  const [tracker, setTracker] = useState<PoseTracker | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    let created: PoseTracker | null = null
    setTracker(null)
    createPoseTracker(model)
      .then((t) => {
        if (cancelled) return t.dispose()
        created = t
        setTracker(t)
      })
      .catch((e) => !cancelled && setError(String(e)))
    return () => {
      cancelled = true
      created?.dispose()
    }
  }, [model])

  return { tracker, error }
}
