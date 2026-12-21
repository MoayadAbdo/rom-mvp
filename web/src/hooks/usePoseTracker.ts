import { useEffect, useState } from 'react'
import type { EngineName } from '../config'
import { STATUS } from '../features/measure/trackingStatus'
import { createPoseTracker } from '../vision/createPoseTracker'
import { ModelSlot } from '../vision/ModelSlot'
import type { PoseTracker } from '../vision/PoseTracker'

/** The body model, loaded once for the page and shared by every assessment. */
const bodyModel = new ModelSlot<PoseTracker>()
/** The screen waiting for the model now, to show the download's progress. */
let showProgress: ((fraction: number) => void) | null = null

/** The chosen body model: loaded the first time, then the same one for every later assessment. */
export function usePoseTracker(engine: EngineName) {
  const [tracker, setTracker] = useState<PoseTracker | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [progress, setProgress] = useState<number | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    setTracker(null)
    setError(null)
    setProgress(null)
    showProgress = setProgress
    bodyModel
      .get(engine, () => createPoseTracker(engine, (p) => showProgress?.(p)))
      .then((t) => {
        if (cancelled) return
        t.reset?.()
        setTracker(t)
      })
      .catch((e: unknown) => {
        if (cancelled) return
        // No reload: the engine's file is fetched with retries (onnxReady), and Try again loads on this page.
        console.error('The body model failed to load:', e)
        setError(STATUS.trackerError)
      })
    return () => {
      cancelled = true
      if (showProgress === setProgress) showProgress = null
    }
  }, [engine, attempt])

  /** Load again after a failure (a failed load isn't kept). */
  const retry = () => setAttempt((n) => n + 1)
  return { tracker, error, progress, retry }
}
