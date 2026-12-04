import type { Side } from '../body/side'
import type { MovementSpec } from '../movements/types'
import type { SessionState } from './RomSession'

export const armName = (side: Side) => (side === 'left' ? 'Left arm' : 'Right arm')

/** "Left hand" for finger and thumb movements, else "Left arm". */
export const limbName = (side: Side, spec: MovementSpec) =>
  spec.view === 'fingers' ? (side === 'left' ? 'Left hand' : 'Right hand') : armName(side)

/** What to show between arms. Side views need a turn; front views don't. */
export function switchText(spec: MovementSpec, arm: Side) {
  if (spec.view === 'hand') return { title: `Now your ${arm} hand`, sub: `Put your ${arm} forearm and hand in view` }
  if (spec.view === 'end-on') return { title: `Now your ${arm} arm`, sub: `Point your ${arm} forearm at the camera, fist closed` }
  if (spec.view === 'fingers') return { title: `Now your ${arm} hand`, sub: `Hold your ${arm} hand close to the camera, as before` }
  return {
    title: `Now your ${arm} arm`,
    sub: spec.view === 'side' ? `Turn around so your ${arm} arm faces the camera` : 'Keep facing the camera',
  }
}

const SETUP_SPOKEN = {
  side: (arm: Side | null) => `Stand side-on, with your ${arm} arm toward the camera.`,
  front: () => 'Face the camera, with your whole upper body in view.',
  hand: (arm: Side | null) => `Put your ${arm} forearm and hand in view.`,
  'end-on': (arm: Side | null) => `Face the camera, and point your ${arm} forearm at it with your elbow at your side.`,
  fingers: (arm: Side | null) => `Hold your ${arm} hand close to the camera.`,
}

const SWITCH_SPOKEN = {
  side: (arm: Side) => `Now turn around, so your ${arm} arm faces the camera.`,
  front: (arm: Side) => `Now your ${arm} arm.`,
  hand: (arm: Side) => `Now your ${arm} hand.`,
  'end-on': (arm: Side) => `Now your ${arm} arm. Point it at the camera.`,
  fingers: (arm: Side) => `Now your ${arm} hand.`,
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
