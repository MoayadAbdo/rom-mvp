import { useEffect, useState } from 'react'
import App from './App'
import { useRoute } from './app/navigation'
import { RecordsApp, type RecordsDeps } from './app/RecordsApp'
import { Home } from './components/Home'
import { jointFromAddress, type Joint } from './features/movements/joints'

/** Keeps settings like ?engine= and ?wrist= (and the screen after #) when moving between screens. */
function addressFor(joint: Joint | null): string {
  const q = new URLSearchParams(location.search)
  q.delete('movement')
  if (joint) q.set('joint', joint.id)
  else q.delete('joint')
  const query = q.toString()
  // Leaving a joint goes back to the joint list, also from older links without a screen after #.
  return `${location.pathname}${query ? `?${query}` : ''}${location.hash || '#/measure'}`
}

/**
 * The records app (sign-in, patients, sessions), or measuring without a patient:
 * #/measure picks a joint, ?joint=… measures it. Nothing is saved without a patient.
 */
export default function Root({ deps }: { deps: RecordsDeps }) {
  const route = useRoute()
  const [joint, setJoint] = useState(() => jointFromAddress(location.search))

  useEffect(() => {
    const onBack = () => setJoint(jointFromAddress(location.search))
    window.addEventListener('popstate', onBack)
    return () => window.removeEventListener('popstate', onBack)
  }, [])

  const go = (next: Joint | null) => {
    history.pushState(null, '', addressFor(next))
    setJoint(next)
    // pushState doesn't announce a new screen after #; tell the router.
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  }

  // Keyed by joint, so switching joints starts a fresh assessment (and the camera starts only here).
  if (joint) return <App key={joint.id} joint={joint} onHome={() => go(null)} />
  if (route.screen === 'quick-measure') return <Home onPick={go} />
  return <RecordsApp deps={deps} route={route} />
}
