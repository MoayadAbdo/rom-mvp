import { useEffect, useState } from 'react'
import App from './App'
import { useRoute } from './app/navigation'
import { RecordsApp, type RecordsDeps } from './app/RecordsApp'
import { HandCompareApp } from './components/handtest/HandCompareApp'
import { HandTestApp } from './components/handtest/HandTestApp'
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

  // ?compare=1: RTMPose and MediaPipe run the same hand test side by side on one camera.
  const compare = new URLSearchParams(location.search).get('compare') === '1'
  const handTest =
    joint?.screen !== 'hand-test' ? null : compare ? <HandCompareApp onHome={() => go(null)} /> : <HandTestApp onHome={() => go(null)} />
  // Keyed by joint, so switching joints starts a fresh assessment (and the camera starts only here).
  if (joint && !handTest) return <App key={joint.id} joint={joint} onHome={() => go(null)} />
  if (route.screen === 'quick-measure') return handTest ?? <Home onPick={go} />
  // The visit the hand test opened from stays (hidden), so Back or "All joints" finds it as it was.
  return (
    <>
      {handTest}
      <div hidden={handTest !== null} style={handTest ? undefined : { display: 'contents' }}>
        <RecordsApp deps={deps} route={route} />
      </div>
    </>
  )
}
