import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { initialEngine } from '../../config'
import { HAND_CHOICES, type HandsChoice } from '../../features/handtest/handChoices'
import { edgeOfView, HAND_STEPS } from '../../features/handtest/handSteps'
import { NO_HAND_FIX, readStep, stepPoints } from '../../features/handtest/readStep'
import { WrongHandBanner } from '../../features/handtest/wrongHandBanner'
import { useCamera } from '../../hooks/useCamera'
import { useHandModel } from '../../hooks/useHandModel'
import { useHandTest } from '../../hooks/useHandTest'
import { usePoseLoop } from '../../hooks/usePoseLoop'
import { usePoseTracker } from '../../hooks/usePoseTracker'
import { useStepVoice } from '../../hooks/useStepVoice'
import { clearOverlay, drawPose } from '../../overlay/drawPose'
import { PairTracker } from '../../vision/PairTracker'
import type { PoseFrame } from '../../vision/PoseTracker'
import { SharedPose } from '../../vision/SharedPose'
import { WithHand } from '../../vision/hand/WithHand'
import { secondHandModel } from '../../vision/hand/handModelSlots'
import { CameraView } from '../CameraView'
import { DemoInset } from '../DemoInset'
import { Guide3D } from '../Guide3D'
import { MirroredView } from '../mirroredView'
import { HandsPicker } from './HandsPicker'
import { QualityBanner } from '../StageOverlays'
import { HandResults } from './HandResults'
import './handtest.css'

interface Props {
  onHome: () => void
}

type Test = ReturnType<typeof useHandTest>

/** Live line under each video: is the hand found, and the step's joints now. */
function liveLine(fix: string | null, angles: Record<string, number | undefined>, needs: string[]) {
  if (fix === NO_HAND_FIX) return 'Looking for your hand…'
  const seen = needs.map((k) => (angles[k] === undefined ? '–' : `${k.split('-')[1].toUpperCase()} ${Math.round(angles[k]!)}°`))
  return `Hand found: ${seen.join('  ')}`
}

/**
 * The hand test run by two hand models at once on the same camera: RTMPose (with its hand finder)
 * on the left, Google's MediaPipe Hand Landmarker on the right, each with its own holds and results,
 * so the two can be compared on the same person and the same moves (?joint=hand&dev=1&compare=1).
 */
export function HandCompareApp({ onHome }: Props) {
  const { videoRef, facing, error } = useCamera()
  const otherVideo = useRef<HTMLVideoElement>(null)
  const canvases = [useRef<HTMLCanvasElement>(null), useRef<HTMLCanvasElement>(null)]
  const [engine] = useState(() => initialEngine(location.search))
  const { tracker: body, error: bodyError } = usePoseTracker(engine)
  // One model after another: starting the ONNX engine for two models at once once failed to load it.
  const rtm = useHandModel(body !== null, 'rtm')
  const mp = useHandModel(rtm.hand !== null, 'mp', secondHandModel)
  const tests = [useHandTest(), useHandTest()]
  const [hands, setHands] = useState<HandsChoice>('right')
  const [lines, setLines] = useState<[string | null, string | null]>([null, null])
  const [fixes, setFixes] = useState<[string | null, string | null]>([null, null])
  const lastShown = useRef(0)
  const [wrongHand] = useState(() => [new WrongHandBanner(), new WrongHandBanner()])

  // The same camera picture in both columns.
  useEffect(() => {
    const timer = setInterval(() => {
      const stream = videoRef.current?.srcObject
      if (stream && otherVideo.current && otherVideo.current.srcObject !== stream) {
        otherVideo.current.srcObject = stream
        void otherVideo.current.play()
      }
    }, 300)
    return () => clearInterval(timer)
  }, [videoRef])

  const { hand: rtmHand, finder: rtmFinder } = rtm
  const { hand: mpHand, finder: mpFinder } = mp
  const trackers = useMemo(() => {
    if (!body || !rtmHand || !mpHand) return null
    const shared = new SharedPose(body)
    const make = (hand: NonNullable<typeof rtmHand>, finder: typeof rtmFinder) => {
      const t = new WithHand(shared, hand, finder ?? undefined)
      t.lookWithoutArm = true
      return t
    }
    const pair = [make(rtmHand, rtmFinder), make(mpHand, mpFinder)] as const
    return { pair, both: new PairTracker(pair[0], pair[1]) }
  }, [body, rtmHand, rtmFinder, mpHand, mpFinder])

  useEffect(() => {
    trackers?.pair.forEach((t, i) => (t.side = tests[i].hand ?? 'right'))
  })

  usePoseLoop(videoRef, trackers?.both ?? null, (first, time) => {
    const video = videoRef.current
    if (!video || !trackers) return
    const frames: (PoseFrame | null)[] = [first, trackers.both.second]
    const aspect = video.videoWidth / video.videoHeight
    const now: [string | null, string | null] = [null, null]
    const fixNow: [string | null, string | null] = [null, null]
    frames.forEach((frame, i) => {
      const canvas = canvases[i].current
      const test: Test = tests[i]
      if (!canvas) return
      clearOverlay(canvas, video)
      const step = test.step
      if (frame) drawPose(canvas, frame.image, step ? stepPoints(step).map((k) => frame.image[k]) : [])
      if (!step || !test.hand) return
      const reading = readStep(step, frame?.image ?? null, test.hand, aspect, test.thumbStraight, frame?.hand?.identity)
      test.update(reading, time)
      now[i] = liveLine(reading.fix, reading.angles, step.needs)
      fixNow[i] = wrongHand[i].show(reading, time)
    })
    if (time - lastShown.current > 150) {
      lastShown.current = time
      setLines(now)
      setFixes(fixNow)
    }
  })

  const lead = tests[0]
  const voice = useStepVoice(lead.step && lead.state.phase === 'step' ? `${lead.state.handIndex}:${lead.step.id}` : lead.state.phase, lead.step?.spoken ?? null, null)
  const loading = error ?? bodyError ?? rtm.error ?? mp.error ?? (trackers ? null : 'Loading both hand models…')
  const started = tests.some((t) => t.state.phase !== 'intro')
  const begin = () => {
    voice.unlock()
    tests.forEach((t) => t.begin(HAND_CHOICES[hands]))
  }

  return (
    <MirroredView.Provider value={facing === 'user'}>
    <main>
      <header className="page-head">
        <button className="back" onClick={onHome}>
          All joints
        </button>
        <h1>Hand test: RTMPose and MediaPipe side by side</h1>
      </header>
      {!started && (
        <div className="compare-start">
          <div className="compare-guide">
            <Guide3D figure="finger-pip" finger="index" edge="thumb" side={hands === 'left' ? 'left' : 'right'} />
          </div>
          <p>Both hand models watch the same camera and run the same steps, each with its own holds. Follow the voice; each side ticks off its steps when its own reading holds still.</p>
          <HandsPicker value={hands} onChange={setHands} />
          <button className="button primary large" disabled={!trackers} onClick={begin}>
            {loading ?? 'Start both'}
          </button>
        </div>
      )}
      <div className="compare">
        {(['RTMPose (ours now)', 'MediaPipe Hand Landmarker'] as const).map((name, i) => (
          <Column
            key={name}
            name={name}
            test={tests[i]}
            videoRef={i === 0 ? videoRef : otherVideo}
            canvasRef={canvases[i]}
            facing={facing}
            line={lines[i]}
            fix={fixes[i]}
          />
        ))}
      </div>
      <div className="controls">
        <button onClick={voice.toggleMute}>{voice.muted ? 'Voice off' : 'Voice on'}</button>
        {started && (
          <button onClick={() => tests.forEach((t) => t.restart())}>Start again</button>
        )}
      </div>
    </main>
    </MirroredView.Provider>
  )
}

interface ColumnProps {
  name: string
  test: Test
  videoRef: RefObject<HTMLVideoElement>
  canvasRef: RefObject<HTMLCanvasElement>
  facing: 'user' | 'environment'
  line: string | null
  fix: string | null
}

/** One model's side: its camera overlay, live reading, current step and, at the end, its results. */
function Column({ name, test, videoRef, canvasRef, facing, line, fix }: ColumnProps) {
  const { state, step, hand } = test
  const done = state.phase === 'done-step'
  return (
    <section className="compare-col">
      <h2>{name}</h2>
      <CameraView videoRef={videoRef} canvasRef={canvasRef} facing={facing}>
        {state.phase === 'step' && <QualityBanner message={fix} />}
        {step && hand && state.phase === 'step' && (
          <DemoInset figure={step.figure} finger={step.finger} edge={edgeOfView(step.view)} pose={step.pose} stepKey={`${state.handIndex}:${step.id}`} side={hand} />
        )}
      </CameraView>
      {line && state.phase !== 'results' && <p className="hand-live">{line}</p>}
      {state.phase === 'results' && <HandResults results={state.results} onRestart={test.restart} />}
      {step && hand && (
        <>
          <p className="step-count">
            Step {state.stepIndex + 1} of {HAND_STEPS.length}
            <span className="arm-chip">{hand === 'left' ? 'Left hand' : 'Right hand'}</span>
          </p>
          <div className="step-card">
            <div className="step-card-fill" style={{ width: `${state.progress * 100}%` }} />
            <h3>{done ? 'Well done' : step.title}</h3>
            <p>{step.how}</p>
          </div>
          <button className="button quiet" onClick={test.skip}>
            Skip this step
          </button>
        </>
      )}
    </section>
  )
}
