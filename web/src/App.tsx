import { useRef, useState } from 'react'
import { CameraView } from './components/CameraView'
import { Controls } from './components/Controls'
import { DebugReadout } from './components/DebugReadout'
import { PositionStatus } from './components/PositionStatus'
import type { ModelName } from './config'
import { armPoints } from './features/elbow/elbowAngle'
import type { SideChoice } from './features/elbow/pickSide'
import { useCamera } from './hooks/useCamera'
import { useElbowSession } from './hooks/useElbowSession'
import { usePoseLoop } from './hooks/usePoseLoop'
import { usePoseTracker } from './hooks/usePoseTracker'
import { clearOverlay, drawPose } from './overlay/drawPose'

export default function App() {
  const { videoRef, facing, toggleFacing, error } = useCamera()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [model, setModel] = useState<ModelName>('heavy')
  const [sideChoice, setSideChoice] = useState<SideChoice>('auto')
  const { tracker, error: loadError } = usePoseTracker(model)
  const { angle, side, issues, debug, handleFrame } = useElbowSession(sideChoice)
  const sideRef = useRef(side)
  sideRef.current = side

  usePoseLoop(videoRef, tracker, (frame) => {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas) return
    clearOverlay(canvas, video)
    if (frame) drawPose(canvas, frame.image, armPoints(frame.image, sideRef.current))
    handleFrame(frame, video.videoWidth / video.videoHeight)
  })

  const status = error ?? loadError ?? (tracker ? null : 'Loading model…')
  const reading = angle === null ? '–' : `${angle.toFixed(0)}°`

  return (
    <main>
      <h1>Elbow angle ({side})</h1>
      <CameraView videoRef={videoRef} canvasRef={canvasRef} facing={facing} />
      <div className={issues.length ? 'readout dim' : 'readout'}>{status ?? reading}</div>
      {!status && <PositionStatus issues={issues} />}
      <Controls
        side={sideChoice}
        onSide={setSideChoice}
        model={model}
        onModel={setModel}
        onSwitchCamera={toggleFacing}
      />
      <DebugReadout {...debug} />
    </main>
  )
}
