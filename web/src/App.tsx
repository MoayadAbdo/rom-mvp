import { useRef, useState } from 'react'
import { CameraView } from './components/CameraView'
import { Controls } from './components/Controls'
import { DebugReadout } from './components/DebugReadout'
import { DemoInset } from './components/DemoInset'
import { SidePanel } from './components/SidePanel'
import { PeopleNote, QualityBanner, StepOverlay } from './components/StageOverlays'
import { initialEngine, testSettings, type EngineName } from './config'
import type { SideChoice } from './features/body/pickSide'
import type { Side } from './features/body/side'
import { initialMovement, MOVEMENTS } from './features/movements/catalog'
import { failing, type Camera } from './features/movements/movementChecks'
import type { MovementId } from './features/movements/types'
import { useBrightness } from './hooks/useBrightness'
import { useCamera } from './hooks/useCamera'
import { useCameraTilt } from './hooks/useCameraTilt'
import { useJointSession } from './hooks/useJointSession'
import { usePoseLoop } from './hooks/usePoseLoop'
import { usePoseTracker } from './hooks/usePoseTracker'
import { useRomSession } from './hooks/useRomSession'
import { useVoice } from './hooks/useVoice'
import { clearOverlay, drawPose } from './overlay/drawPose'

export default function App() {
  const { videoRef, facing, toggleFacing, error } = useCamera()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [engine, setEngine] = useState<EngineName>(() => initialEngine(location.search))
  const [movement, setMovement] = useState<MovementId>(() => initialMovement(location.search))
  const [test] = useState(() => testSettings(location.search))
  const spec = MOVEMENTS[movement]
  const { tracker, error: loadError, progress } = usePoseTracker(engine)
  const rom = useRomSession({ holds: test.holds })
  const s = rom.state
  const measuring = s.phase !== 'intro' && s.phase !== 'results'
  const sideChoice: SideChoice = measuring && s.arm ? s.arm : 'auto'
  const { angle, people, side, checks, debug, handleFrame } = useJointSession(spec, sideChoice)
  const { tilt, requestPermission } = useCameraTilt()
  const brightness = useBrightness(videoRef)

  const camera = useRef<Camera>({})
  camera.current = { tilt, brightness }
  const highlight = useRef<number[]>([])
  highlight.current = spec.measured(side)

  usePoseLoop(videoRef, tracker, (frame, time) => {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas) return
    clearOverlay(canvas, video)
    if (frame) drawPose(canvas, frame.image, highlight.current.map((i) => frame.image[i]))
    const now = handleFrame(frame, video.videoWidth / video.videoHeight, time, camera.current)
    // Readings use the raw angle; ?readings=smoothed uses the steadied one (the earlier way).
    rom.update(test.smoothReadings ? now.angle : now.raw, now.positionOk, time)
  })

  const issue = failing(checks)[0] ?? null
  const voice = useVoice(s, spec, issue)
  const begin = (arms: Side[]) => {
    voice.unlock()
    void requestPermission()
    rom.begin(arms, { maxStart: spec.maxStart, minChange: spec.minChange, minEndAlone: spec.minEndAlone })
  }

  const loading = progress === null ? 'Loading model…' : `Loading model… ${Math.round(progress * 100)}%`
  const status = error ?? loadError ?? (tracker ? null : loading)
  const step = s.phase === 'step' ? s.steps[s.stepIndex] : null
  const positionOk = checks.length > 0 && checks.every((c) => c.ok)

  return (
    <main>
      <h1>
        {spec.name} <span className="side">{side} arm</span>
      </h1>
      <div className="stage">
        <div className="camera-col">
          <CameraView videoRef={videoRef} canvasRef={canvasRef} facing={facing} onPick={(x, y) => tracker?.lockAt(x, y)}>
            {measuring && <QualityBanner message={issue} />}
            {step && (
              <DemoInset figure={spec.figure} pose={step.pose} normalEnd={spec.normal?.end} stepKey={String(s.stepIndex)} />
            )}
            <PeopleNote people={people} />
            <StepOverlay session={s} spec={spec} />
          </CameraView>
          <div className={positionOk ? 'readout' : 'readout dim'}>
            {status ?? (angle === null ? '–' : `${angle.toFixed(0)}°`)}
          </div>
        </div>
        <SidePanel
          session={s}
          spec={spec}
          checks={checks}
          onMovement={setMovement}
          onBegin={begin}
          onSkip={rom.skip}
          onRestart={rom.restart}
        />
      </div>
      <Controls
        engine={engine}
        onEngine={setEngine}
        onSwitchCamera={toggleFacing}
        muted={voice.muted}
        onToggleVoice={voice.toggleMute}
      />
      <DebugReadout {...debug} />
      {(test.smoothReadings || test.holds === 'old') && (
        <p className="debug">
          Test settings: readings from the {test.smoothReadings ? 'stabilized' : 'raw'} angle, {test.holds} hold rule
        </p>
      )}
    </main>
  )
}
