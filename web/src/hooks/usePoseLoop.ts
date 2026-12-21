import { useEffect, useRef, type RefObject } from 'react'
import type { PoseFrame, PoseTracker } from '../vision/PoseTracker'
import { modelRuns } from '../vision/RunQueue'

type OnFrame = (frame: PoseFrame | null, timeMs: number) => void

/**
 * Runs the tracker on new video frames and passes each result to onFrame.
 * Skips frames while the model is still busy, so slow models never pile up. Runs wait their turn
 * with every other loop's (see modelRuns).
 */
export function usePoseLoop(
  videoRef: RefObject<HTMLVideoElement>,
  tracker: PoseTracker | null,
  onFrame: OnFrame,
) {
  const onFrameRef = useRef(onFrame)
  onFrameRef.current = onFrame

  useEffect(() => {
    if (!tracker) return
    let handle = 0
    let lastTime = -1
    let busy = false
    let stopped = false

    const tick = () => {
      handle = requestAnimationFrame(tick)
      const video = videoRef.current
      if (busy || !video || video.readyState < 2 || video.currentTime === lastTime) return
      lastTime = video.currentTime
      busy = true
      const time = performance.now()
      modelRuns
        .run(() => tracker.track(video, time))
        .then((frame) => !stopped && onFrameRef.current(frame, time))
        .catch((e: unknown) => {
          console.error('Reading a camera frame failed:', e)
          if (!stopped) onFrameRef.current(null, time)
        })
        .finally(() => (busy = false))
    }
    handle = requestAnimationFrame(tick)
    return () => {
      stopped = true
      cancelAnimationFrame(handle)
    }
  }, [tracker, videoRef])
}
