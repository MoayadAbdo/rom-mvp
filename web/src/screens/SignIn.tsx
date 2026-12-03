import { useState, type FormEvent } from 'react'
import { text } from '../text'

const T = text.signIn

/** Demo sign-in: a name on this device, no password. A hosted sign-in replaces this screen. */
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
    <main className="page sign-in">
      <h1 className="title">{T.title}</h1>
      <p className="lead">{T.lead}</p>
      <form onSubmit={submit} className="sheet sign-in-form">
        <label className="field">
          <span className="field-label">{T.name}</span>
          <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={80} required />
          <span className="field-help">{T.nameHelp}</span>
        </label>
        <button className="button primary" disabled={busy || !name.trim()}>
          {T.button}
        </button>
      </form>
      <section className="note-box" aria-labelledby="demo-title">
        <h2 id="demo-title">{T.demoTitle}</h2>
        <p>{T.demoNote}</p>
        <p>{T.privacy}</p>
      </section>
    </main>
  )
}
