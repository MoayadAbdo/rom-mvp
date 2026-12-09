import { useEffect, useState } from 'react'
import { MEDIAPIPE_HAND_URL, RTM_HAND_FINDER_URL, RTM_HAND_URL, WASM_PATH, type HandEngine } from '../config'
import type { HandFinder, HandModel } from '../vision/hand/HandModel'
import { ModelSlot } from '../vision/ModelSlot'

type HandModels = { hand: HandModel; finder: HandFinder; dispose(): void }
/** One slot per hand model, so the side-by-side screen can hold both; each loaded once for the page. */
const handModels: Record<HandEngine, ModelSlot<HandModels>> = { rtm: new ModelSlot(), mp: new ModelSlot() }

/** Loads the hand model and the hand finder the first time a movement needs them, and keeps them until the page closes. */
export function useHandModel(needed: boolean, engine: HandEngine) {
  const [models, setModels] = useState<{ hand: HandModel; finder: HandFinder } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [wanted, setWanted] = useState(needed)
  const [attempt, setAttempt] = useState(0)
  if (needed && !wanted) setWanted(true)

  useEffect(() => {
    if (!wanted) return
    let cancelled = false
    setError(null)
    const load = engine === 'mp' ? loadMediapipe : loadRtm
    handModels[engine]
      .get(engine, async () => {
        const loaded = await load()
        return { ...loaded, dispose: () => disposeBoth(loaded) }
      })
      .then((loaded) => !cancelled && setModels(loaded))
      .catch((e) => !cancelled && setError(`Hand model failed to load: ${String(e)}`))
    return () => {
      cancelled = true
    }
  }, [wanted, engine, attempt])

  /** Load again after a failure (a failed load isn't kept). */
  const retry = () => setAttempt((n) => n + 1)
  return { hand: models?.hand ?? null, finder: models?.finder ?? null, error, retry }
}

async function loadRtm() {
  const { createRtmHandModel, createRtmHandFinder } = await import('../vision/hand/RtmHandModel')
  return { hand: await createRtmHandModel(RTM_HAND_URL), finder: await createRtmHandFinder(RTM_HAND_FINDER_URL) }
}

/** MediaPipe finds and follows the hands itself: one object is both the finder and the model. */
async function loadMediapipe() {
  const [{ FilesetResolver, HandLandmarker }, { MediapipeVideoHands }] = await Promise.all([
    import('@mediapipe/tasks-vision'),
    import('../vision/hand/MediapipeVideoHands'),
  ])
  const vision = await FilesetResolver.forVisionTasks(WASM_PATH)
  const landmarker = await HandLandmarker.createFromOptions(vision, {
    baseOptions: { modelAssetPath: MEDIAPIPE_HAND_URL, delegate: 'GPU' },
    runningMode: 'VIDEO',
    numHands: 2,
  })
  const hands = new MediapipeVideoHands(landmarker)
  return { hand: hands, finder: hands }
}

function disposeBoth({ hand, finder }: { hand: HandModel; finder: HandFinder }) {
  hand.dispose()
  if ((finder as unknown) !== (hand as unknown)) finder.dispose()
}
