import type { Side } from '../elbow/elbowAngle'
import type { Movement, SessionState } from './RomSession'

export const MOVEMENT_TEXT: Record<Movement, { title: string; how: string; spoken: string }> = {
  straighten: {
    title: 'Straighten your arm',
    how: 'Let it hang fully straight and hold still.',
    spoken: 'Straighten your arm fully, and hold still.',
  },
  bend: {
    title: 'Bend your elbow',
    how: 'Bend it as far as you can and hold still.',
    spoken: 'Bend your elbow as far as you can, and hold still.',
  },
}

export const armName = (side: Side) => (side === 'left' ? 'Left arm' : 'Right arm')

/** What the voice says when the assessment moves to a new phase or step. Null = nothing. */
export function spokenPrompt(s: SessionState): string | null {
  const step = s.steps[s.stepIndex]
  switch (s.phase) {
    case 'setup':
      return `Stand side-on, with your ${s.arm} arm toward the camera.`
    case 'step':
      return MOVEMENT_TEXT[step.movement].spoken
    case 'celebrate':
      return 'Well done.'
    case 'switch':
      return `Now turn around, so your ${s.arm} arm faces the camera.`
    case 'results':
      return 'All done. Here are your results.'
    default:
      return null
  }
}
