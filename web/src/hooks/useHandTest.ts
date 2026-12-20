import { useCallback, useRef, useState } from 'react'
import type { Side } from '../features/body/side'
import { HandTestSession, type HandTestState } from '../features/handtest/HandTestSession'
import type { StepFrame } from '../features/handtest/readStep'

const same = (a: HandTestState, b: HandTestState) =>
  a.phase === b.phase && a.stepIndex === b.stepIndex && a.handIndex === b.handIndex && a.hint === b.hint && Math.abs(a.progress - b.progress) < 0.03

/** The hand test, fed one reading per frame. Re-renders only on visible change. */
export function useHandTest() {
  const session = useRef<HandTestSession>()
  session.current ??= new HandTestSession()
  const [state, setState] = useState<HandTestState>(() => session.current!.current)
  const last = useRef(state)

  const publish = useCallback((next: HandTestState, force = false) => {
    if (!force && same(next, last.current)) return
    last.current = next
    setState(next)
  }, [])

  const update = useCallback((frame: StepFrame, t: number) => publish(session.current!.update(frame, t)), [publish])
  const begin = useCallback((hands: Side[]) => {
    session.current!.begin(hands)
    publish(session.current!.current, true)
  }, [publish])
  const skip = useCallback(() => {
    session.current!.skip()
    publish(session.current!.current, true)
  }, [publish])
  const restart = useCallback(() => {
    session.current!.restart()
    publish(session.current!.current, true)
  }, [publish])

  return { state, step: session.current.step, hand: session.current.hand, thumbStraight: session.current.thumbStraight, update, begin, skip, restart }
}
