import type { Movement } from '../features/rom/RomSession'

// Side view of a person facing right. The forearm turns at the elbow:
// 0° hangs straight down, larger angles swing it forward and up.
const SHOULDER = { x: 100, y: 76 }
const ELBOW = { x: 100, y: 136 }
const FOREARM = 56
const RANGE_RADIUS = 34

const at = (deg: number, r: number) => {
  const rad = (deg * Math.PI) / 180
  return { x: ELBOW.x + r * Math.sin(rad), y: ELBOW.y + r * Math.cos(rad) }
}

function arc(from: number, to: number, r: number) {
  const a = at(from, r)
  const b = at(to, r)
  return `M ${a.x} ${a.y} A ${r} ${r} 0 ${to - from > 180 ? 1 : 0} 0 ${b.x} ${b.y}`
}

/** Arm segment with a paper-coloured edge so it stands out from the body behind it. */
function Limb({ x1, y1, x2, y2 }: { x1: number; y1: number; x2: number; y2: number }) {
  return (
    <>
      <line className="guide-edge" x1={x1} y1={y1} x2={x2} y2={y2} />
      <line className="guide-arm" x1={x1} y1={y1} x2={x2} y2={y2} />
    </>
  )
}

interface Props {
  /** Plays this movement once and stops on its end pose. */
  movement?: Movement
  /** Shows a measured range as an arc, with the arm at the most bent angle. */
  range?: { extension: number; flexion: number }
}

/** Side-view figure: demonstrates a movement, or shows a measured range. */
export function MoveGuide({ movement, range }: Props) {
  const pose = range ? range.flexion : movement === 'bend' ? 145 : 0
  const label = movement === 'straighten' ? 'Demo: straighten the arm'
    : movement === 'bend' ? 'Demo: bend the elbow fully'
    : range ? `Measured range ${Math.round(range.extension)} to ${Math.round(range.flexion)} degrees`
    : 'Standing side-on to the camera'

  return (
    <svg className="guide" viewBox="0 0 200 250" role="img" aria-label={label}>
      <path className="guide-normal" d={arc(0, 150, RANGE_RADIUS)} />
      {range && <path className="guide-range" d={arc(range.extension, range.flexion, RANGE_RADIUS)} />}
      <g className="guide-body">
        <circle cx="104" cy="38" r="15" />
        <path d="M 118 34 L 126 41 L 118 44 Z" />
        <rect x="87" y="58" width="26" height="94" rx="12" />
        <path className="guide-legs" d="M 95 146 L 92 236 L 106 236 M 106 146 L 110 236 L 124 236" />
      </g>
      <Limb x1={SHOULDER.x} y1={SHOULDER.y} x2={ELBOW.x} y2={ELBOW.y} />
      <g className={movement ? `guide-forearm play-${movement}` : 'guide-forearm'} style={{ rotate: `${-pose}deg` }}>
        <Limb x1={ELBOW.x} y1={ELBOW.y} x2={ELBOW.x} y2={ELBOW.y + FOREARM} />
        <circle className="guide-hand" cx={ELBOW.x} cy={ELBOW.y + FOREARM} r="6.5" />
      </g>
      <circle className="guide-joint" cx={ELBOW.x} cy={ELBOW.y} r="4" />
    </svg>
  )
}
