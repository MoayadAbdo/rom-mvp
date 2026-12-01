import type { MovementSpec } from '../features/movements/types'
import type { SessionState } from '../features/rom/RomSession'
import { switchText } from '../features/rom/prompts'

const deg = (v: number) => `${Math.round(v)}°`

/** Amber bar across the top of the video with the one thing to fix now. */
export function QualityBanner({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <div className="banner" role="status">
      {message}
    </div>
  )
}

/** Shown when more than one person is in view: only the highlighted one is measured. */
export function PeopleNote({ people }: { people: number }) {
  if (people < 2) return null
  return (
    <div className="people-note" role="status">
      {people} people in view. Tap the person to measure.
    </div>
  )
}

/** "Well done" between steps, and "turn around" between arms, over the video. */
export function StepOverlay({ session, spec }: { session: SessionState; spec: MovementSpec }) {
  if (session.phase === 'celebrate') {
    return (
      <div className="overlay" role="status">
        <svg className="overlay-check" viewBox="0 0 48 48" aria-hidden="true">
          <circle cx="24" cy="24" r="22" />
          <path d="M 14 25 L 21 32 L 34 17" />
        </svg>
        <p className="overlay-title">Well done</p>
        {session.lastReading !== null && <p className="overlay-sub">{deg(session.lastReading)}</p>}
      </div>
    )
  }
  if (session.phase === 'switch' && session.arm) {
    const text = switchText(spec, session.arm)
    return (
      <div className="overlay" role="status">
        <p className="overlay-title">{text.title}</p>
        <p className="overlay-sub">{text.sub}</p>
      </div>
    )
  }
  return null
}
