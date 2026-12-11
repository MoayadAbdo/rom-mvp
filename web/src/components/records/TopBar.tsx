import { useRoute } from '../../app/navigation'
import { text } from '../../text'
import { Brand } from './Brand'

interface Props {
  name: string
  onSignOut: () => void
}

/** App name, the patients, who is signed in, and sign out. Hidden when printing. */
export function TopBar({ name, onSignOut }: Props) {
  const onList = useRoute().screen === 'patients'
  return (
    <header className="topbar no-print">
      <Brand href="#/patients" />
      <nav aria-label={text.app.mainNav}>
        <a className="nav-link" href="#/patients" aria-current={onList ? 'page' : undefined}>
          {text.app.backToPatients}
        </a>
      </nav>
      <div className="topbar-end">
        <span className="who" title={text.app.signedName(name)}>
          {text.app.signedName(name)}
        </span>
        <button type="button" className="button quiet" onClick={onSignOut}>
          {text.app.signOut}
        </button>
      </div>
    </header>
  )
}
