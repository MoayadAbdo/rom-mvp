import { useEffect, useMemo, useRef, useState } from 'react'
import { CameraView } from './components/CameraView'
import { Controls } from './components/Controls'
import { DebugReadout } from './components/DebugReadout'
import { DemoInset } from './components/DemoInset'
import { MeasureHeader } from './components/MeasureHeader'
import { SidePanel } from './components/SidePanel'
import { PeopleNote, QualityBanner, StepOverlay } from './components/StageOverlays'
import { initialEngine, testSettings, type EngineName } from './config'
import type { SideChoice } from './features/body/pickSide'
import type { Side } from './features/body/side'
import { initialMovement, initialWristSetup, movementSpec } from './features/movements/catalog'
import { failing, type Camera } from './features/movements/movementChecks'
import { offered, type Joint } from './features/movements/joints'
import type { MovementId, WristSetup } from './features/movements/types'
import { readingsFrom } from './features/records/sessionPlan'
import { useBrightness } from './hooks/useBrightness'
import { useCamera } from './hooks/useCamera'
import { useCameraTilt } from './hooks/useCameraTilt'
import { useHandModel } from './hooks/useHandModel'
import { useJointSession } from './hooks/useJointSession'
import { usePlanSteps, type MeasurePlan } from './hooks/usePlanSteps'
import { usePoseLoop } from './hooks/usePoseLoop'
import { usePoseTracker } from './hooks/usePoseTracker'
import { useRomSession } from './hooks/useRomSession'
import { useVoice } from './hooks/useVoice'
import { clearOverlay, drawPose } from './overlay/drawPose'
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
  const { videoRef, facing, toggleFacing, error } = useCamera()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [engine, setEngine] = useState<EngineName>(() => initialEngine(location.search))
  const [chosen, setMovement] = useState<MovementId>(() => initialMovement(location.search, movements))
  const movement = steps?.movement ?? chosen
  const [wristSetup, setWristSetup] = useState<WristSetup>(() => initialWristSetup(location.search))
  const [test] = useState(() => testSettings(location.search))
  const spec = movementSpec(movement, wristSetup)
  const { tracker: body, error: loadError, progress } = usePoseTracker(engine)
  // Wrist movements also run the hand model, on the measured arm's hand.
  const { hand, error: handError } = useHandModel(spec.usesHand === true)
  const withHand = useMemo(() => (body && hand ? new WithHand(body, hand) : null), [body, hand])
  const tracker = spec.usesHand ? withHand : body
  const rom = useRomSession({ holds: test.holds })
  const s = rom.state
  const measuring = s.phase !== 'intro' && s.phase !== 'results'
  const sideChoice: SideChoice = measuring && s.arm ? s.arm : 'auto'
  const { angle, people, side, checks, debug, handleFrame } = useJointSession(spec, sideChoice)
  useEffect(() => {
    if (withHand) withHand.side = side
  }, [withHand, side])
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

  const loading = progress === null ? 'Loading model…' : `Loading model… ${Math.round(progress * 100)}%`
  const status = error ?? loadError ?? handError ?? (tracker ? null : body ? 'Loading hand model…' : loading)
  const step = s.phase === 'step' ? s.steps[s.stepIndex] : null
  const positionOk = checks.length > 0 && checks.every((c) => c.ok)

  return (
    <main className="measure">
      <MeasureHeader movementName={spec.name} side={side} steps={steps} onLeave={leave} />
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
          movements={movements}
          wristSetup={wristSetup}
          steps={steps}
          onMovement={setMovement}
          onWristSetup={setWristSetup}
          onBegin={begin}
          onSkip={rom.skip}
          onRestart={rom.restart}
          onKeep={keep}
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
