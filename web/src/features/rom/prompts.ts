import type { Side } from '../body/side'
import type { MovementSpec } from '../movements/types'
import type { SessionState } from './RomSession'

export const armName = (side: Side) => (side === 'left' ? 'Left arm' : 'Right arm')

/** What to show between arms. Side views need a turn; front views don't. */
export function switchText(spec: MovementSpec, arm: Side) {
  return {
    title: `Now your ${arm} arm`,
    sub: spec.view === 'side' ? `Turn around so your ${arm} arm faces the camera` : 'Keep facing the camera',
  }
}

/** What the voice says when the assessment moves to a new phase or step. Null = nothing. */
export function spokenPrompt(s: SessionState, spec: MovementSpec): string | null {
  const step = s.steps[s.stepIndex]
  switch (s.phase) {
    case 'setup':
      return spec.view === 'side'
        ? `Stand side-on, with your ${s.arm} arm toward the camera.`
        : 'Face the camera, with your whole upper body in view.'
    case 'step':
      return spec[step.pose].spoken
    case 'celebrate':
      return 'Well done.'
    case 'switch':
      return s.arm ? (spec.view === 'side' ? `Now turn around, so your ${s.arm} arm faces the camera.` : `Now your ${s.arm} arm.`) : null
    case 'results':
      return 'All done. Here are your results.'
    default:
      return null
  }
}
