import { MirroredView } from './components/mirroredView'
import { useEffect, useMemo, useRef, useState } from 'react'
import { CameraView } from './components/CameraView'
import { Controls } from './components/Controls'
import { DebugReadout } from './components/DebugReadout'
import { VideoReadout } from './components/VideoReadout'
import { fingerOf } from './features/movements/fingerMovements'
import { DemoInset } from './components/DemoInset'
import { MeasureHeader } from './components/MeasureHeader'
import { SidePanel } from './components/SidePanel'
import { PeopleNote, QualityBanner, StepOverlay } from './components/StageOverlays'
import { handEngine, initialEngine, testSettings, type EngineName } from './config'
import type { SideChoice } from './features/body/pickSide'
import type { Side } from './features/body/side'
import { initialMovement, initialWristSetup, movementSpec } from './features/movements/catalog'
import { failing, type Camera } from './features/movements/movementChecks'
import { offered, type Joint } from './features/movements/joints'
import { LoadError } from './components/LoadError'
import { fromRest } from './features/rom/restZero'
import type { MovementId, WristSetup } from './features/movements/types'
import { readingsFrom } from './features/records/sessionPlan'
import { useBrightness } from './hooks/useBrightness'
import { useCamera } from './hooks/useCamera'
import { useCameraTilt } from './hooks/useCameraTilt'
import { useCheckRecords } from './hooks/useCheckRecords'
import { useHandModel } from './hooks/useHandModel'
import { AccuracyPanel } from './components/check/AccuracyPanel'
import { useJointSession } from './hooks/useJointSession'
import { usePlanSteps, type MeasurePlan } from './hooks/usePlanSteps'
import { usePoseLoop } from './hooks/usePoseLoop'
import { HAND_UNSEEN_GAP_MS } from './features/rom/RomSession'
import { usePoseTracker } from './hooks/usePoseTracker'
import { useRomSession } from './hooks/useRomSession'
import { useVoice } from './hooks/useVoice'
import { clearOverlay, drawPose } from './overlay/drawPose'
import { useVideoPlaying } from './hooks/useVideoPlaying'
import { ARM_CHOICES, nowLine } from './features/measure/armsLine'
import { startBlocker, STATUS, trackingStatus } from './features/measure/trackingStatus'
import { readSwitches } from './features/display/displaySwitches'
import './screens/measure.css'
import { text } from './text'
import { WithHand } from './vision/hand/WithHand'

interface Props {
  joint: Joint
  onHome: () => void
  /** A patient's session: the movements and arms chosen beforehand, measured in turn. */
  plan?: MeasurePlan
}

/** The assessment for one joint: only its movements are offered. */
export default function App({ joint, onHome, plan }: Props) {
  const steps = usePlanSteps(plan)
  const [movements] = useState(() => plan?.movements ?? offered(joint, location.search))
  const { videoRef, facing, toggleFacing, error, stopped, restart, cameras, cameraId, chooseCamera, zoom, setZoom } = useCamera()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [engine, setEngine] = useState<EngineName>(() => initialEngine(location.search))
  const [chosen, setMovement] = useState<MovementId>(() => initialMovement(location.search, movements))
  const movement = steps?.movement ?? chosen
  const [wristSetup, setWristSetup] = useState<WristSetup>(() => initialWristSetup(location.search))
  const [test] = useState(() => testSettings(location.search))
  const checkRecords = useCheckRecords()
  const [dev] = useState(() => readSwitches(location.search).dev)
  const [armsChoice, setArmsChoice] = useState<keyof typeof ARM_CHOICES>('both')
  const cameraOn = useVideoPlaying(videoRef)
  const [showAccuracy, setShowAccuracy] = useState(false)
  const spec = movementSpec(movement, wristSetup)
  const { tracker: body, error: loadError, progress, retry: retryBody } = usePoseTracker(engine)
  // Wrist, forearm, thumb and finger movements also run the hand model, on the measured arm's hand.
  const { hand, finder: handFinder, error: handError, retry: retryHand } = useHandModel(spec.usesHand === true, handEngine(location.search, spec.view === 'fingers' ? 'fingers' : 'wrist'))
  const withHand = useMemo(() => (body && hand ? new WithHand(body, hand, handFinder ?? undefined) : null), [body, hand, handFinder])
  const tracker = spec.usesHand ? withHand : body
  const rom = useRomSession({ holds: test.holds, ...(spec.usesHand ? { unseenGapMs: HAND_UNSEEN_GAP_MS } : {}) })
  const s = rom.state
  const measuring = s.phase !== 'intro' && s.phase !== 'results'
  const sideChoice: SideChoice = measuring && s.arm ? s.arm : 'auto'
  const { angle, people, side, checks, debug, handleFrame } = useJointSession(spec, sideChoice, s)
  useEffect(() => {
    if (!withHand) return
    withHand.side = side
    withHand.endOn = spec.view === 'end-on'
    // Fingers are measured close to the camera, where the arm may be out of view.
    withHand.lookWithoutArm = spec.view === 'fingers'
  }, [withHand, side, spec.view])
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
    if (frame && test.overlay) drawPose(canvas, frame.image, highlight.current.map((i) => frame.image[i]))
    const now = handleFrame(frame, video.videoWidth / video.videoHeight, time, { ...camera.current, pixelsTall: video.videoHeight })
    // Readings use the raw angle; ?readings=smoothed uses the steadied one (the earlier way).
    rom.update(test.smoothReadings ? now.angle : now.raw, now.positionOk, time)
  })

  const issue = failing(checks)[0] ?? null
  const voice = useVoice(s, spec, issue)
  const begin = (arms: Side[]) => {
    voice.unlock()
    void requestPermission()
    rom.begin(arms, { maxStart: spec.maxStart, minChange: spec.minChange, minEndAlone: spec.minEndAlone, zeroAtRest: spec.zeroAtRest })
  }

  // Patient sessions: keep this movement's readings and go on to the next (or finish).
  const keep = () => {
    if (!steps) return
    const arms = [...new Set(s.steps.map((st) => st.arm))]
    const method = { model: engine, ...(spec.usesHand ? { wristSetup } : {}) }
    steps.keep(readingsFrom(s.results, arms, spec.id, spec.normal, method))
    rom.restart()
  }
  const leave = () => {
    const losing = steps && (steps.hasReadings() || s.phase !== 'intro')
    if (losing && !confirm(text.measure.stopConfirm)) return
    if (steps) steps.plan.onStop()
    else onHome()
  }

  // One plain line under the camera, and why Start waits; developer words stay behind Advanced.
  const ready = { cameraError: error, cameraStopped: stopped, cameraOn, trackerError: loadError ?? handError, trackerReady: tracker !== null }
  const status = trackingStatus({ ...ready, progress, fix: issue, checked: checks.length > 0 })
  const blocker = startBlocker(ready)
  const armOrder = s.phase !== 'intro' && s.steps.length > 0 ? [...new Set(s.steps.map((st) => st.arm))] : steps ? steps.plan.arms : ARM_CHOICES[armsChoice]
  const now = nowLine(armOrder, s.phase === 'intro' ? null : s.arm, spec.view === 'fingers' ? 'hand' : 'arm')
  const step = s.phase === 'step' ? s.steps[s.stepIndex] : null
  const positionOk = checks.length > 0 && checks.every((c) => c.ok)

  return (
    <MirroredView.Provider value={facing === 'user'}>
    <main className="measure">
      <MeasureHeader movementName={spec.name} now={now} steps={steps} onLeave={leave} />
      {test.check && (
        <button className="back" onClick={() => setShowAccuracy((v) => !v)}>
          Accuracy so far ({checkRecords.records.length})
        </button>
      )}
      <div className="stage">
        <div className="camera-col">
          <CameraView videoRef={videoRef} canvasRef={canvasRef} facing={facing} onPick={(x, y) => tracker?.lockAt(x, y)} starting={!cameraOn && !error}>
            {measuring && <QualityBanner message={issue} />}
            {step && test.overlay && (
              <DemoInset figure={spec.figure} finger={fingerOf(spec.id)} pose={step.pose} normalEnd={spec.normal?.end} stepKey={String(s.stepIndex)} side={step.arm} />
            )}
            <PeopleNote people={people} />
            <StepOverlay session={s} spec={spec} />
          </CameraView>
          {stopped ? (
            <LoadError message={STATUS.cameraStopped} onRetry={restart} />
          ) : loadError || handError ? (
            <LoadError message={status.text} onRetry={loadError ? retryBody : retryHand} />
          ) : (
            <>
              {cameraOn && tracker && angle !== null && (
                <div className={positionOk ? 'readout' : 'readout dim'}>
                  {angle === null ? '–' : <>{(s.arm ? fromRest(angle, s.rest[s.arm]) : angle).toFixed(0)}<span className="unit">°</span></>}
                </div>
              )}
              <p className={`tracking-status is-${status.tone}`} role="status" aria-live="polite">
                {status.text}
              </p>
            </>
          )}
        </div>
        {showAccuracy ? (
          <AccuracyPanel
            records={checkRecords.records}
            onRemove={checkRecords.remove}
            onClear={checkRecords.clear}
            onClose={() => setShowAccuracy(false)}
          />
        ) : (
          <SidePanel
            session={s}
            spec={spec}
            checks={checks}
            movements={movements}
            wristSetup={wristSetup}
            steps={steps}
            onMovement={setMovement}
            onWristSetup={setWristSetup}
            onBegin={begin}
            onSkip={rom.skip}
            onRestart={rom.restart}
            onKeep={keep}
            check={test.check ? { model: engine, setup: spec.usesHand ? wristSetup : undefined, onSave: checkRecords.add } : undefined}
            arms={armsChoice}
            onArms={setArmsChoice}
            blocker={blocker}
          />
        )}
      </div>
      <Controls
        camera={{ cameras, cameraId, onCamera: chooseCamera, zoom, onZoom: setZoom }}
        engine={engine}
        onEngine={setEngine}
        onSwitchCamera={toggleFacing}
        muted={voice.muted}
        onToggleVoice={voice.toggleMute}
        dev={dev}
      >
        <DebugReadout {...debug} />
        <VideoReadout videoRef={videoRef} />
        {(test.smoothReadings || test.holds === 'old') && (
          <p className="debug">
            Test settings: readings from the {test.smoothReadings ? 'stabilized' : 'raw'} angle, {test.holds} hold rule
          </p>
        )}
      </Controls>
    </main>
    </MirroredView.Provider>
  )
}
