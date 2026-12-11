import type { ReactNode } from 'react'
import type { Loaded } from '../../app/useLoad'
import { text } from '../../text'

/** Loading, failed, or not found; otherwise the screen itself. */
export function LoadState<T>({ loaded, children }: { loaded: Loaded<T | null>; children: (data: T) => ReactNode }) {
  if (loaded.error)
    return (
      <main className="page state">
        <div className="state-box" role="alert">
          <p className="error">{text.app.loadFailed}</p>
          <p className="muted">{text.app.loadFailedHelp}</p>
        </div>
      </main>
    )
  if (loaded.data === undefined)
    return (
      <p className="page muted state-loading" role="status">
        {text.app.loading}
      </p>
    )
  if (loaded.data === null)
    return (
      <main className="page state">
        <div className="state-box">
          <p>{text.app.notFound}</p>
          <a className="button" href="#/patients">
            {text.app.backToPatients}
          </a>
        </div>
      </main>
    )
  return <>{children(loaded.data)}</>
}
