import type { ReactNode } from 'react'
import type { Loaded } from '../../app/useLoad'
import { text } from '../../text'

/** Loading, failed, or not found; otherwise the screen itself. */
export function LoadState<T>({ loaded, children }: { loaded: Loaded<T | null>; children: (data: T) => ReactNode }) {
  if (loaded.error)
    return (
      <main className="page">
        <p className="error">{text.app.loadFailed}</p>
        <p className="muted">{text.app.loadFailedHelp}</p>
      </main>
    )
  if (loaded.data === undefined) return <p className="page muted">{text.app.loading}</p>
  if (loaded.data === null)
    return (
      <main className="page">
        <p>{text.app.notFound}</p>
        <a href="#/patients">{text.app.backToPatients}</a>
      </main>
    )
  return <>{children(loaded.data)}</>
}
