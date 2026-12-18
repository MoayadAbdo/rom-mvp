import { useState, type CSSProperties, type MouseEvent, type ReactNode, type RefObject, type SyntheticEvent } from 'react'
import type { Facing } from '../hooks/useCamera'

interface Props {
  videoRef: RefObject<HTMLVideoElement>
  canvasRef: RefObject<HTMLCanvasElement>
  facing: Facing
  /** Tap on the video: picture coordinates 0–1 (not mirrored), to pick the person to follow. */
  onPick?: (x: number, y: number) => void
  /** Overlays drawn over the video (banner, demo, messages). */
  children?: ReactNode
  /** The camera is still starting: say so instead of showing an empty box. */
  starting?: boolean
}

export function CameraView({ videoRef, canvasRef, facing, onPick, children, starting = false }: Props) {
  const mirrored = facing === 'user'
  // The picture's own shape, so the box can size itself to fit the window.
  const [aspect, setAspect] = useState<number | null>(null)
  const readAspect = (e: SyntheticEvent<HTMLVideoElement>) => {
    const { videoWidth, videoHeight } = e.currentTarget
    if (videoWidth > 0 && videoHeight > 0) setAspect(videoWidth / videoHeight)
  }
  const pick = (e: MouseEvent<HTMLDivElement>) => {
    const video = videoRef.current
    if (!onPick || !video || e.target !== e.currentTarget.querySelector('canvas')) return
    const r = video.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width
    onPick(mirrored ? 1 - x : x, (e.clientY - r.top) / r.height)
  }
  return (
    <div className={starting ? 'camera is-starting' : 'camera'} onClick={pick} style={aspect ? ({ '--video-aspect': aspect } as CSSProperties) : undefined}>
      <video ref={videoRef} className={mirrored ? 'mirrored' : ''} playsInline muted onLoadedMetadata={readAspect} onResize={readAspect} />
      <canvas ref={canvasRef} className={mirrored ? 'mirrored' : ''} />
      {starting && (
        <p className="camera-starting" role="status">
          Starting the camera…
        </p>
      )}
      {children}
    </div>
  )
}
