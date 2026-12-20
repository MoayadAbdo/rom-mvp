import { useCallback, useEffect, useState } from 'react'
import { pageVoice, Speaker } from '../features/voice/Speaker'

const WARN_AFTER_MS = 1500
const WARN_GAP_MS = 6000

/** Speaks each step's prompt once (when `key` changes) and fixes that last, for step flows without a RomSession. */
export function useStepVoice(key: string, prompt: string | null, issue: string | null) {
  const [speaker] = useState(() => new Speaker(pageVoice()))
  const [muted, setMuted] = useState(false)

  useEffect(() => {
    if (prompt) speaker.say(prompt, { interrupt: true })
    // Only when the step changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  useEffect(() => {
    if (!issue) return
    const timer = setTimeout(() => speaker.say(issue, { minGapMs: WARN_GAP_MS }), WARN_AFTER_MS)
    return () => clearTimeout(timer)
  }, [issue, speaker])

  const toggleMute = useCallback(() => {
    speaker.muted = !speaker.muted
    if (speaker.muted) speaker.stop()
    setMuted(speaker.muted)
  }, [speaker])
  const unlock = useCallback(() => speaker.say(' '), [speaker])

  return { muted, toggleMute, unlock }
}
