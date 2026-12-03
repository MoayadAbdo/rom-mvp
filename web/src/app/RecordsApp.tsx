import { useEffect, useMemo, useState } from 'react'
import { TopBar } from '../components/records/TopBar'
import type { DemoAuth } from '../features/auth/DemoAuth'
import type { Route } from '../features/navigation/route'
import type { RecordsStore } from '../features/records/RecordsStore'
import type { Therapist } from '../features/records/types'
import { EditPatient, NewPatient } from '../screens/PatientForm'
import { PatientList } from '../screens/PatientList'
import { PatientProfile } from '../screens/PatientProfile'
import { Report } from '../screens/Report'
import { SessionSummary } from '../screens/SessionSummary'
import { SignIn } from '../screens/SignIn'
import { StartSession } from '../screens/StartSession'
import { text } from '../text'
import { go } from './navigation'
import { RecordsContext, type Records } from './RecordsContext'

export interface RecordsDeps {
  /** The demo sign-in; a hosted provider would bring its own sign-in screen instead. */
  auth: DemoAuth
  /** The signed-in therapist's records (on this device for now). */
  openStore(therapist: Therapist): RecordsStore
  addDemoPatients(therapist: Therapist): Promise<void>
}

function Screen({ route }: { route: Route }) {
  switch (route.screen) {
    case 'new-patient':
      return <NewPatient />
    case 'patient':
      return <PatientProfile key={route.patientId} patientId={route.patientId} />
    case 'edit-patient':
      return <EditPatient key={route.patientId} patientId={route.patientId} />
    case 'start-session':
      return <StartSession key={`${route.patientId}-${route.repeat}`} patientId={route.patientId} repeat={route.repeat} />
    case 'session':
      return <SessionSummary key={route.sessionId} patientId={route.patientId} sessionId={route.sessionId} justSaved={route.justSaved} />
    case 'report':
      return <Report key={route.patientId} patientId={route.patientId} />
    default:
      return <PatientList />
  }
}

/** Sign-in, then the therapist's patients and sessions. */
export function RecordsApp({ deps, route }: { deps: RecordsDeps; route: Route }) {
  const [therapist, setTherapist] = useState<Therapist | null | undefined>(undefined)
  useEffect(() => {
    void deps.auth.current().then(setTherapist)
  }, [deps])

  const records = useMemo<Records | null>(() => {
    if (!therapist) return null
    return {
      store: deps.openStore(therapist),
      isDemo: deps.auth.isDemo,
      signOut: () => void deps.auth.signOut().then(() => setTherapist(null)),
      addDemoPatients: () => deps.addDemoPatients(therapist),
    }
  }, [deps, therapist])

  if (therapist === undefined) return <p className="page muted">{text.app.loading}</p>
  if (!records || !therapist) {
    return (
      <SignIn
        onSignIn={async (name) => {
          const signedIn = await deps.auth.signIn(name)
          // Ask the browser not to clear saved records when space runs low.
          void navigator.storage?.persist?.()
          go({ screen: 'patients' })
          setTherapist(signedIn)
        }}
      />
    )
  }
  return (
    <RecordsContext.Provider value={records}>
      <TopBar name={therapist.name} isDemo={records.isDemo} onSignOut={records.signOut} />
      <Screen route={route} />
    </RecordsContext.Provider>
  )
}
