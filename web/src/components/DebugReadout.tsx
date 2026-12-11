import type { Debug } from '../hooks/useJointSession'

const deg = (v: number | null) => (v === null ? '–' : `${v.toFixed(0)}°`)

export function DebugReadout({ raw2d, raw3d, fps, visibility }: Debug) {
  return (
    <p className="debug">
      <span>this frame {deg(raw2d)}</span>
      <span>3D guess {deg(raw3d)}</span>
      <span>{fps.toFixed(0)} fps</span>
      <span>visibility {visibility.toFixed(2)}</span>
    </p>
  )
}
