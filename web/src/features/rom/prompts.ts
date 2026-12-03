import type { Side } from '../body/side'
import type { MovementSpec } from '../movements/types'
import type { SessionState } from './RomSession'

export const armName = (side: Side) => (side === 'left' ? 'Left arm' : 'Right arm')

/** What to show between arms. Side views need a turn; front views don't. */
export function switchText(spec: MovementSpec, arm: Side) {
  if (spec.view === 'hand') return { title: `Now your ${arm} hand`, sub: `Put your ${arm} forearm and hand in view` }
  return {
    title: `Now your ${arm} arm`,
    sub: spec.view === 'side' ? `Turn around so your ${arm} arm faces the camera` : 'Keep facing the camera',
  }
}

const SETUP_SPOKEN = {
  side: (arm: Side | null) => `Stand side-on, with your ${arm} arm toward the camera.`,
  front: () => 'Face the camera, with your whole upper body in view.',
  hand: (arm: Side | null) => `Put your ${arm} forearm and hand in view.`,
}

const SWITCH_SPOKEN = {
  side: (arm: Side) => `Now turn around, so your ${arm} arm faces the camera.`,
  front: (arm: Side) => `Now your ${arm} arm.`,
  hand: (arm: Side) => `Now your ${arm} hand.`,
}

/** What the voice says when the assessment moves to a new phase or step. Null = nothing. */
export function spokenPrompt(s: SessionState, spec: MovementSpec): string | null {
  const step = s.steps[s.stepIndex]
  switch (s.phase) {
    case 'setup':
      return SETUP_SPOKEN[spec.view](s.arm)
    case 'step':
      return spec[step.pose].spoken
    case 'celebrate':
      return 'Well done.'
    case 'switch':
      return s.arm ? SWITCH_SPOKEN[spec.view](s.arm) : null
    case 'results':
      return 'All done. Here are your results.'
    default:
      return null
  }
}
