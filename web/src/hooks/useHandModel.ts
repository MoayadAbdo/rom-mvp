import { useEffect, useState } from 'react'
import { MEDIAPIPE_HAND_URL, RTM_HAND_FINDER_URL, RTM_HAND_URL, WASM_PATH, type HandEngine } from '../config'
import type { HandFinder, HandModel } from '../vision/hand/HandModel'

/** Loads the hand model and the hand finder the first time a movement needs them, and keeps them until the page closes. */
export function useHandModel(needed: boolean, engine: HandEngine) {
  const [models, setModels] = useState<{ hand: HandModel; finder: HandFinder } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [wanted, setWanted] = useState(needed)
  if (needed && !wanted) setWanted(true)

  useEffect(() => {
    if (!wanted) return
    let cancelled = false
    let created: { hand: HandModel; finder: HandFinder } | null = null
    const load = engine === 'mp' ? loadMediapipe : loadRtm
    load()
      .then((loaded) => {
        if (cancelled) {
          disposeBoth(loaded)
          return
        }
        created = loaded
        setModels(loaded)
      })
      .catch((e) => !cancelled && setError(`Hand model failed to load: ${String(e)}`))
    return () => {
      cancelled = true
      if (created) disposeBoth(created)
    }
  }, [wanted, engine])

  return { hand: models?.hand ?? null, finder: models?.finder ?? null, error }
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
