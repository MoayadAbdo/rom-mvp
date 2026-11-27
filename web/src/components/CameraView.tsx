import type { ReactNode, RefObject } from 'react'
import type { Facing } from '../hooks/useCamera'

interface Props {
  videoRef: RefObject<HTMLVideoElement>
  canvasRef: RefObject<HTMLCanvasElement>
  facing: Facing
  /** Overlays drawn over the video (banner, demo, messages). */
  children?: ReactNode
}

export function CameraView({ videoRef, canvasRef, facing, children }: Props) {
  const mirror = facing === 'user' ? 'mirrored' : ''
  return (
    <div className="camera">
      <video ref={videoRef} className={mirror} playsInline muted />
      <canvas ref={canvasRef} className={mirror} />
      {children}
    </div>
  )
}
