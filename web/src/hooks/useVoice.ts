import { useCallback, useEffect, useState } from 'react'
import type { MovementSpec } from '../features/movements/types'
import type { SessionState } from '../features/rom/RomSession'
import { spokenPrompt } from '../features/rom/prompts'
import { pageVoice, Speaker } from '../features/voice/Speaker'

/** A position problem must last this long before it is spoken. */
const WARN_AFTER_MS = 1500
/** And the same warning is not repeated sooner than this. */
const WARN_GAP_MS = 6000

/** Speaks each new step, and position warnings that persist. */
export function useVoice(session: SessionState, spec: MovementSpec, firstIssue: string | null) {
  const [speaker] = useState(() => new Speaker(pageVoice()))
  const [muted, setMuted] = useState(false)

  const key = `${session.phase}:${session.stepIndex}`
  useEffect(() => {
    const prompt = spokenPrompt(session, spec)
    if (prompt) speaker.say(prompt, { interrupt: true })
    // Only when the phase or step changes, not on every hold update.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  const active = session.phase === 'setup' || session.phase === 'step'
  useEffect(() => {
    if (!active || !firstIssue) return
    const timer = setTimeout(() => speaker.say(firstIssue, { minGapMs: WARN_GAP_MS }), WARN_AFTER_MS)
    return () => clearTimeout(timer)
  }, [active, firstIssue, speaker])

  const toggleMute = useCallback(() => {
    speaker.muted = !speaker.muted
    if (speaker.muted) speaker.stop()
    setMuted(speaker.muted)
  }, [speaker])

  /** Browsers only allow speech after a tap; call this from the Start button. */
  const unlock = useCallback(() => speaker.say(' '), [speaker])
  const say = useCallback((text: string) => speaker.say(text, { interrupt: true }), [speaker])

  return { muted, toggleMute, unlock, say }
}
