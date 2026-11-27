import type { Debug } from '../hooks/useElbowSession'

const deg = (v: number | null) => (v === null ? '–' : `${v.toFixed(0)}°`)

export function DebugReadout({ raw2d, raw3d, fps, visibility }: Debug) {
  return (
    <p className="debug">
      this frame {deg(raw2d)} · 3D guess {deg(raw3d)} · {fps.toFixed(0)} fps · visibility{' '}
      {visibility.toFixed(2)}
    </p>
  )
}
