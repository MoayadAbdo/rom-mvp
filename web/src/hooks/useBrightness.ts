import { useEffect, useState, type RefObject } from 'react'
import { meanBrightness } from '../features/setup/setupChecks'

const SAMPLE_SIZE = 16
const EVERY_MS = 500

/** Average brightness of the camera picture, sampled twice a second on a tiny copy. */
export function useBrightness(videoRef: RefObject<HTMLVideoElement>) {
  const [brightness, setBrightness] = useState<number | null>(null)

  useEffect(() => {
    const canvas = new OffscreenCanvas(SAMPLE_SIZE, SAMPLE_SIZE)
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    const timer = setInterval(() => {
      const video = videoRef.current
      if (!ctx || !video || video.readyState < 2) return
      ctx.drawImage(video, 0, 0, SAMPLE_SIZE, SAMPLE_SIZE)
      setBrightness(meanBrightness(ctx.getImageData(0, 0, SAMPLE_SIZE, SAMPLE_SIZE).data))
    }, EVERY_MS)
    return () => clearInterval(timer)
  }, [videoRef])

  return brightness
}
