import type { RefObject } from 'react'
import type { Facing } from '../hooks/useCamera'

interface Props {
  videoRef: RefObject<HTMLVideoElement>
  canvasRef: RefObject<HTMLCanvasElement>
  facing: Facing
}

export function CameraView({ videoRef, canvasRef, facing }: Props) {
  const mirror = facing === 'user' ? 'mirrored' : ''
  return (
    <div className="camera">
      <video ref={videoRef} className={mirror} playsInline muted />
      <canvas ref={canvasRef} className={mirror} />
    </div>
  )
}
