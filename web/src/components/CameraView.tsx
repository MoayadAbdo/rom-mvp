import type { MouseEvent, ReactNode, RefObject } from 'react'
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
  const pick = (e: MouseEvent<HTMLDivElement>) => {
    const video = videoRef.current
    if (!onPick || !video || e.target !== e.currentTarget.querySelector('canvas')) return
    const r = video.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width
    onPick(mirrored ? 1 - x : x, (e.clientY - r.top) / r.height)
  }
  return (
    <div className={starting ? 'camera is-starting' : 'camera'} onClick={pick}>
      <video ref={videoRef} className={mirrored ? 'mirrored' : ''} playsInline muted />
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
