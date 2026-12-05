import { useEffect, useState } from 'react'
import { RTM_HAND_FINDER_URL, RTM_HAND_URL } from '../config'
import type { HandFinder, HandModel } from '../vision/hand/HandModel'

/** Loads the hand model and the hand finder the first time a movement needs them, and keeps them until the page closes. */
export function useHandModel(needed: boolean) {
  const [models, setModels] = useState<{ hand: HandModel; finder: HandFinder } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [wanted, setWanted] = useState(needed)
  if (needed && !wanted) setWanted(true)

  useEffect(() => {
    if (!wanted) return
    let cancelled = false
    let created: { hand: HandModel; finder: HandFinder } | null = null
    import('../vision/hand/RtmHandModel')
      .then(async ({ createRtmHandModel, createRtmHandFinder }) => ({
        hand: await createRtmHandModel(RTM_HAND_URL),
        finder: await createRtmHandFinder(RTM_HAND_FINDER_URL),
      }))
      .then((loaded) => {
        if (cancelled) {
          loaded.hand.dispose()
          loaded.finder.dispose()
          return
        }
        created = loaded
        setModels(loaded)
      })
      .catch((e) => !cancelled && setError(`Hand model failed to load: ${String(e)}`))
    return () => {
      cancelled = true
      created?.hand.dispose()
      created?.finder.dispose()
    }
  }, [wanted])

  return { hand: models?.hand ?? null, finder: models?.finder ?? null, error }
}
