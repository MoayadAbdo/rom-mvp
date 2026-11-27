import { useEffect, useRef, type RefObject } from 'react'
import type { PoseFrame, PoseTracker } from '../vision/PoseTracker'

type OnFrame = (frame: PoseFrame | null) => void

/** Runs the tracker on every new video frame and passes the result to onFrame. */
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

    const tick = () => {
      const video = videoRef.current
      if (video && video.readyState >= 2 && video.currentTime !== lastTime) {
        lastTime = video.currentTime
        onFrameRef.current(tracker.track(video, performance.now()))
      }
      handle = requestAnimationFrame(tick)
    }
    handle = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(handle)
  }, [tracker, videoRef])
}
