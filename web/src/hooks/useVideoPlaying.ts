import { useEffect, useState, type RefObject } from 'react'

/** True while the video shows a picture: false until the camera starts, and again while it switches. */
export function useVideoPlaying(videoRef: RefObject<HTMLVideoElement>): boolean {
  const [playing, setPlaying] = useState(false)
  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    const on = () => setPlaying(true)
    const off = () => setPlaying(false)
    if (!video.paused && video.readyState >= 2) on()
    video.addEventListener('playing', on)
    video.addEventListener('emptied', off)
    return () => {
      video.removeEventListener('playing', on)
      video.removeEventListener('emptied', off)
    }
  }, [videoRef])
  return playing
}
