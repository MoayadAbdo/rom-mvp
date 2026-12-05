import { useCallback, useEffect, useRef, useState } from 'react'
import { browserSpeech, Speaker } from '../features/voice/Speaker'

const WARN_AFTER_MS = 1500
const WARN_GAP_MS = 6000

/** Speaks each step's prompt once (when `key` changes) and fixes that last, for step flows without a RomSession. */
export function useStepVoice(key: string, prompt: string | null, issue: string | null) {
  const speaker = useRef(new Speaker(browserSpeech()))
  const [muted, setMuted] = useState(false)

  useEffect(() => {
    if (prompt) speaker.current.say(prompt, { interrupt: true })
    // Only when the step changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  useEffect(() => {
    if (!issue) return
    const timer = setTimeout(() => speaker.current.say(issue, { minGapMs: WARN_GAP_MS }), WARN_AFTER_MS)
    return () => clearTimeout(timer)
  }, [issue])

  const toggleMute = useCallback(() => {
    speaker.current.muted = !speaker.current.muted
    if (speaker.current.muted) speaker.current.stop()
    setMuted(speaker.current.muted)
  }, [])
  const unlock = useCallback(() => speaker.current.say(' '), [])

  return { muted, toggleMute, unlock }
}
