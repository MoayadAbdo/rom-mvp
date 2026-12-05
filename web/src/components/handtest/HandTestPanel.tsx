import { useState } from 'react'
import type { Side } from '../../features/body/side'
import { HAND_STEPS, type HandStep } from '../../features/handtest/handSteps'
import type { HandTestState } from '../../features/handtest/HandTestSession'
import { Guide3D } from '../Guide3D'
import { HandResults } from './HandResults'

const HAND_CHOICES: Record<string, Side[]> = { both: ['right', 'left'], right: ['right'], left: ['left'] }

interface Props {
  state: HandTestState
  step: HandStep | null
  hand: Side | null
  onBegin: (hands: Side[]) => void
  onSkip: () => void
  onRestart: () => void
}

/** The hand test's side panel: the setup, then each step with its hold, then the results. */
export function HandTestPanel({ state, step, hand, onBegin, onSkip, onRestart }: Props) {
  const [hands, setHands] = useState('right')
  if (state.phase === 'results') return <aside className="panel wide"><HandResults results={state.results} onRestart={onRestart} /></aside>
  if (step && hand) {
    const done = state.phase === 'done-step'
    return (
      <aside className="panel">
        <p className="step-count">
          Step {state.stepIndex + 1} of {HAND_STEPS.length}
          <span className="arm-chip">{hand === 'left' ? 'Left hand' : 'Right hand'}</span>
        </p>
        <div className="step-card">
          <div className="step-card-fill" style={{ width: `${state.progress * 100}%` }} />
          <h2>{done ? 'Well done' : step.title}</h2>
          <p>
            <strong>{hand === 'left' ? 'Left hand. ' : 'Right hand. '}</strong>
            {step.how}
          </p>
        </div>
        <ol className="hand-steps">
          {HAND_STEPS.map((s, i) => (
            <li key={s.id} className={i < state.stepIndex || (i === state.stepIndex && done) ? 'done' : i === state.stepIndex ? 'now' : ''}>
              {s.title}
            </li>
          ))}
        </ol>
        <button className="quiet" onClick={onSkip}>
          Skip this step
        </button>
      </aside>
    )
  }
  return (
    <aside className="panel">
      <Guide3D figure="finger-pip" finger="index" side={hands === 'left' ? 'left' : 'right'} />
      <h2>Hand test</h2>
      <p>
        Every finger and thumb joint in {HAND_STEPS.length} short holds: the open and curled fingers from the thumb side, the thumb with
        the palm to the camera, then the little-finger side. Sit with your hand close to the camera (30–60 cm). Each hold takes about 2 seconds; a voice guides you.
      </p>
      <label className="field">
        Hands to measure
        <select value={hands} onChange={(e) => setHands(e.target.value)}>
          <option value="right">Right hand</option>
          <option value="left">Left hand</option>
          <option value="both">Both hands</option>
        </select>
      </label>
      <button className="primary" onClick={() => onBegin(HAND_CHOICES[hands])}>
        Start hand test
      </button>
    </aside>
  )
}
