import { useState, type FormEvent } from 'react'
import { Brand } from '../components/records/Brand'
import { text } from '../text'
import './signIn.css'

const T = text.signIn

/**
 * Sign in with a name on this device. Signing in and making an account are the same step (the first
 * sign-in with a name makes it). A hosted sign-in replaces this screen.
 */
export function SignIn({ onSignIn }: { onSignIn: (name: string) => Promise<void> }) {
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    setBusy(true)
    try {
      await onSignIn(name)
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <header className="topbar">
        <Brand />
      </header>
      <main className="page signin">
        <div className="signin-form">
          <h1 className="title">{T.title}</h1>
          <p className="lead">{T.lead}</p>
          <form onSubmit={submit}>
            <label className="field">
              <span className="field-label">{T.name}</span>
              <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={80} required aria-describedby="name-help" />
              <span className="field-help" id="name-help">
                {T.nameHelp}
              </span>
            </label>
            <button className="button primary signin-main" disabled={busy}>
              {T.button}
            </button>
            <p className="signin-new muted">{T.newLead}</p>
          </form>
        </div>
        <p className="signin-privacy muted">{T.privacy}</p>
      </main>
    </>
  )
}
