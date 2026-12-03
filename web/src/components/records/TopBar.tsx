import { text } from '../../text'

interface Props {
  name: string
  isDemo: boolean
  onSignOut: () => void
}

/** App name, who is signed in, and sign out. Hidden when printing. */
export function TopBar({ name, isDemo, onSignOut }: Props) {
  return (
    <header className="topbar no-print">
      <a className="mark" href="#/patients">
        {text.app.name} <small>{text.app.sub}</small>
      </a>
      {isDemo && <span className="demo-badge">{text.app.demo}</span>}
      <span className="who">{name}</span>
      <button className="button" onClick={onSignOut}>
        {text.app.signOut}
      </button>
    </header>
  )
}
