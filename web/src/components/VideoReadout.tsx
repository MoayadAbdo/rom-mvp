import type { RefObject } from 'react'
import { videoLine } from '../features/camera/videoActual'
import { useVideoActual } from '../hooks/useVideoActual'

/** The camera's real picture size and frame rate, for the developer details. */
export function VideoReadout({ videoRef }: { videoRef: RefObject<HTMLVideoElement> }) {
  const actual = useVideoActual(videoRef)
  return actual && <p className="debug">{videoLine(actual)}</p>
}
