import { MirroredView } from '../mirroredView'
import { useEffect, useMemo, useRef, useState } from 'react'
import { handEngine, initialEngine, testSettings } from '../../config'
import { edgeOfView } from '../../features/handtest/handSteps'
import { NO_HAND_FIX, readStep, stepPoints, type StepFrame } from '../../features/handtest/readStep'
import { WrongHandBanner } from '../../features/handtest/wrongHandBanner'
import { useCamera } from '../../hooks/useCamera'
import { useHandModel } from '../../hooks/useHandModel'
import { useHandTest } from '../../hooks/useHandTest'
import { usePoseLoop } from '../../hooks/usePoseLoop'
import { usePoseTracker } from '../../hooks/usePoseTracker'
import { useStepVoice } from '../../hooks/useStepVoice'
import { clearOverlay, drawPose } from '../../overlay/drawPose'
import { WithHand } from '../../vision/hand/WithHand'
import { CameraView } from '../CameraView'
import { DemoInset } from '../DemoInset'
import { QualityBanner } from '../StageOverlays'
import { HandTestPanel } from './HandTestPanel'
import { CameraControls } from '../CameraControls'
import { LoadError } from '../LoadError'
import { STATUS } from '../../features/measure/trackingStatus'
import './handtest.css'

interface Props {
  onHome: () => void
}

/** The whole-hand test: every finger and thumb joint in a few holds, results as TAM, flexion and extension. */
export function HandTestApp({ onHome }: Props) {
  const { videoRef, facing, toggleFacing, error, stopped, restart, cameras, cameraId, chooseCamera, zoom, setZoom } = useCamera()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [engine] = useState(() => initialEngine(location.search))
  const [settings] = useState(() => testSettings(location.search))
  const { tracker: body, error: loadError, retry: retryBody } = usePoseTracker(engine)
  // After the body model: two models starting the ONNX engine at once can fail to load it.
  const { hand: handModel, finder, error: handError, retry: retryHand } = useHandModel(body !== null, handEngine(location.search, 'fingers'))
  const withHand = useMemo(() => (body && handModel ? new WithHand(body, handModel, finder ?? undefined) : null), [body, handModel, finder])
  const test = useHandTest()
  const [fix, setFix] = useState<string | null>(null)
  const lastFix = useRef<string | null>(null)
  const [wrongHand] = useState(() => new WrongHandBanner())
  const [live, setLive] = useState<string | null>(null)
  const lastLive = useRef(0)

  useEffect(() => {
    if (!withHand) return
    withHand.side = test.hand ?? 'right'
    // The hand is close to the camera: found anywhere, with or without the arm in view.
    withHand.lookWithoutArm = true
  }, [withHand, test.hand])

  usePoseLoop(videoRef, withHand, (frame, time) => {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas) return
    clearOverlay(canvas, video)
    const step = test.step
    if (frame && settings.overlay) drawPose(canvas, frame.image, step ? stepPoints(step).map((i) => frame.image[i]) : [])
    if (!step || !test.hand) return
    const reading: StepFrame = readStep(step, frame?.image ?? null, test.hand, video.videoWidth / video.videoHeight, test.thumbStraight, frame?.hand?.identity)
    test.update(reading, time)
    // What the camera sees, a few times a second: is the hand found, and the step's joints now.
    if (time - lastLive.current > 150) {
      lastLive.current = time
      const seen = step.needs.map((k) => (reading.angles[k] === undefined ? null : `${k.split('-')[1].toUpperCase()} ${Math.round(reading.angles[k]!)}°`))
      setLive(reading.fix === NO_HAND_FIX ? 'Looking for your hand…' : `Hand found${seen.some(Boolean) ? ': ' + seen.map((s) => s ?? '–').join('  ') : ''}`)
    }
    const shown = wrongHand.show(reading, time)
    if (shown !== lastFix.current) {
      lastFix.current = shown
      setFix(shown)
    }
  })

  const firstStep = test.state.stepIndex === 0
  const prompt = test.step ? `${firstStep && test.hand ? `Use your ${test.hand} hand. ` : ''}${test.step.spoken}` : null
  // The hint (a curl bent only at the knuckle) shows when the hand is right.
  const banner = test.state.phase === 'step' ? (fix ?? test.state.hint) : null
  const voice = useStepVoice(test.step && test.state.phase === 'step' ? `${test.state.handIndex}:${test.step.id}` : test.state.phase, prompt, banner)
  const status = error ?? loadError ?? handError ?? (withHand ? null : 'Loading models…')
  const measuring = test.state.phase === 'step' || test.state.phase === 'done-step'

  return (
    <MirroredView.Provider value={facing === 'user'}>
    <main>
      <header className="page-head">
        <button className="back" onClick={onHome}>
          All joints
        </button>
        <h1>
          Hand test {test.hand && <span className="side">{test.hand} hand</span>}
        </h1>
      </header>
      <div className={test.state.phase === 'results' ? 'stage results-stage' : 'stage'}>
        <div className="camera-col">
          <CameraView videoRef={videoRef} canvasRef={canvasRef} facing={facing}>
            {measuring && <QualityBanner message={banner} />}
            {test.step && test.state.phase === 'step' && settings.overlay && (
              <DemoInset figure={test.step.figure} finger={test.step.finger} edge={edgeOfView(test.step.view)} pose={test.step.pose} stepKey={`${test.state.handIndex}:${test.step.id}`} side={test.hand ?? 'right'} />
            )}
          </CameraView>
          {stopped ? (
            <LoadError message={STATUS.cameraStopped} onRetry={restart} />
          ) : loadError || handError ? (
            <LoadError message={(loadError ?? handError)!} onRetry={loadError ? retryBody : retryHand} />
          ) : status ? (
            <div className="readout dim">{status}</div>
          ) : (
            measuring && live && <p className="hand-live">{live}</p>
          )}
        </div>
        <HandTestPanel
          state={test.state}
          step={test.step}
          hand={test.hand}
          onBegin={(hands) => {
            voice.unlock()
            test.begin(hands)
          }}
          onSkip={test.skip}
          onRestart={test.restart}
        />
      </div>
      <div className="controls">
        <button onClick={toggleFacing}>Switch camera</button>
        <CameraControls cameras={cameras} cameraId={cameraId} onCamera={chooseCamera} zoom={zoom} onZoom={setZoom} />
        <button onClick={voice.toggleMute}>{voice.muted ? 'Voice off' : 'Voice on'}</button>
      </div>
    </main>
    </MirroredView.Provider>
  )
}
