import { useEffect, useState } from 'react'
import App from './App'
import { HandCompareApp } from './components/handtest/HandCompareApp'
import { HandTestApp } from './components/handtest/HandTestApp'
import { Home } from './components/Home'
import { jointFromAddress, type Joint } from './features/movements/joints'

/** Keeps settings like ?engine= and ?wrist= when moving between screens. */
function addressFor(joint: Joint | null): string {
  const q = new URLSearchParams(location.search)
  q.delete('movement')
  if (joint) q.set('joint', joint.id)
  else q.delete('joint')
  const query = q.toString()
  return query ? `?${query}` : location.pathname
}

/** Home screen, or the assessment for one joint. The address says which, so Back works. */
export default function Root() {
  const [joint, setJoint] = useState(() => jointFromAddress(location.search))

  useEffect(() => {
    const onBack = () => setJoint(jointFromAddress(location.search))
    window.addEventListener('popstate', onBack)
    return () => window.removeEventListener('popstate', onBack)
  }, [])

  const go = (next: Joint | null) => {
    history.pushState(null, '', addressFor(next))
    setJoint(next)
  }

  // Keyed by joint, so switching joints starts a fresh assessment (and the camera starts only here).
  if (!joint) return <Home onPick={go} />
  if (joint.screen === 'hand-test') {
    // ?compare=1: RTMPose and MediaPipe run the same hand test side by side on one camera.
    const compare = new URLSearchParams(location.search).get('compare') === '1'
    return compare ? <HandCompareApp onHome={() => go(null)} /> : <HandTestApp onHome={() => go(null)} />
  }
  return <App key={joint.id} joint={joint} onHome={() => go(null)} />
}
