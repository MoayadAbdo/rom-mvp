import { useEffect, useState } from 'react'
import { RTM_HAND_URL } from '../config'
import type { HandModel } from '../vision/hand/HandModel'

/** Loads the hand model the first time a movement needs it, and keeps it until the page closes. */
export function useHandModel(needed: boolean) {
  const [hand, setHand] = useState<HandModel | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [wanted, setWanted] = useState(needed)
  if (needed && !wanted) setWanted(true)

  useEffect(() => {
    if (!wanted) return
    let cancelled = false
    let created: HandModel | null = null
    import('../vision/hand/RtmHandModel')
      .then(({ createRtmHandModel }) => createRtmHandModel(RTM_HAND_URL))
      .then((model) => {
        if (cancelled) return model.dispose()
        created = model
        setHand(model)
      })
      .catch((e) => !cancelled && setError(`Hand model failed to load: ${String(e)}`))
    return () => {
      cancelled = true
      created?.dispose()
    }
  }, [wanted])

  return { hand, error }
}
