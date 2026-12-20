import { useEffect, useState, type RefObject } from 'react'
import type { VideoActual } from '../features/camera/videoActual'

/** requestVideoFrameCallback is missing in some browsers (Firefox before 132). */
type FrameVideo = Omit<HTMLVideoElement, 'requestVideoFrameCallback' | 'cancelVideoFrameCallback'> & {
  requestVideoFrameCallback?: (cb: () => void) => number
  cancelVideoFrameCallback?: (id: number) => void
}

/** The camera's real picture size and frame rate, checked once a second. */
export function useVideoActual(videoRef: RefObject<HTMLVideoElement>): VideoActual | null {
  const [actual, setActual] = useState<VideoActual | null>(null)
  useEffect(() => {
    const video = videoRef.current as FrameVideo | null
    if (!video) return
    let frames = 0
    let callback = 0
    const count = () => {
      frames += 1
      callback = video.requestVideoFrameCallback?.(count) ?? 0
    }
    callback = video.requestVideoFrameCallback?.(count) ?? 0
    let last = performance.now()
    const timer = window.setInterval(() => {
      const now = performance.now()
      const track = (video.srcObject as MediaStream | null)?.getVideoTracks?.()[0]
      const reported = track?.getSettings?.().frameRate
      setActual({
        width: video.videoWidth,
        height: video.videoHeight,
        reportedRate: typeof reported === 'number' ? reported : null,
        measuredRate: video.requestVideoFrameCallback ? (frames * 1000) / (now - last) : null,
      })
      frames = 0
      last = now
    }, 1000)
    return () => {
      window.clearInterval(timer)
      if (callback) video.cancelVideoFrameCallback?.(callback)
    }
  }, [videoRef])
  return actual
}
