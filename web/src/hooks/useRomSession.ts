import { useCallback, useRef, useState } from 'react'
import type { Side } from '../features/body/side'
import { RomSession, type EndLimits, type SessionOptions, type SessionState } from '../features/rom/RomSession'

const same = (a: SessionState, b: SessionState) =>
  a.phase === b.phase &&
  a.stepIndex === b.stepIndex &&
  a.settling === b.settling &&
  a.lastReading === b.lastReading &&
  Math.abs(a.holdProgress - b.holdProgress) < 0.03

/** The guided assessment, fed with the shown angle every frame. Re-renders only on visible change. */
export function useRomSession(options: Partial<SessionOptions> = {}) {
  const session = useRef<RomSession>()
  session.current ??= new RomSession(options)
  const [state, setState] = useState<SessionState>(() => session.current!.state())
  const last = useRef(state)

  const publish = useCallback((next: SessionState, force = false) => {
    if (!force && same(next, last.current)) return
    last.current = next
    setState(next)
  }, [])

  const update = useCallback(
    (angle: number | null, positionOk: boolean, timeMs: number) =>
      publish(session.current!.update(angle, positionOk, timeMs)),
    [publish],
  )
  const begin = useCallback((arms: Side[], limits: EndLimits) => {
    session.current!.begin(arms, limits)
    publish(session.current!.state(), true)
  }, [publish])
  const skip = useCallback(() => {
    session.current!.skip()
    publish(session.current!.state(), true)
  }, [publish])
  const restart = useCallback(() => {
    session.current!.restart()
    publish(session.current!.state(), true)
  }, [publish])

  return { state, update, begin, skip, restart }
}
