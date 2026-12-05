// Visual review page for the 3D guide.
// One figure: ?figure=elbow&mode=start|end|whole|range&side=right&w=320&ratio=0.8&end=140&normal=150
// Several (each needs its own WebGL context, so keep it under ~12): ?figures=elbow,shoulder-side&modes=start,end
import { createRoot } from 'react-dom/client'
import { Guide3D } from '../src/components/Guide3D'
import { MirroredView } from '../src/components/mirroredView'
import type { Side } from '../src/features/body/side'
import { FIGURE_MOTION } from '../src/features/guide3d/figureMotion'
import type { FingerName, Figure } from '../src/features/movements/types'
import '../src/index.css'

const q = new URLSearchParams(location.search)
const figures = (q.get('figures') ?? q.get('figure') ?? 'elbow').split(',') as Figure[]
const modes = (q.get('modes') ?? q.get('mode') ?? 'whole').split(',')
const side = (q.get('side') ?? 'right') as Side
const finger = (q.get('finger') ?? undefined) as FingerName | undefined
const edge = (q.get('edge') ?? undefined) as 'thumb' | 'little' | undefined
const width = Number(q.get('w') ?? (figures.length > 1 ? 220 : 320))

function item(figure: Figure, mode: string) {
  const ratio = Number(q.get('ratio') ?? (mode === 'whole' ? 0.75 : 1.25))
  const pose = mode === 'start' || mode === 'end' ? mode : undefined
  const motion = FIGURE_MOTION[figure]
  const normalEnd = q.get('normal') === 'none' ? null : Number(q.get('normal') ?? motion.end)
  const range = mode === 'range' ? { start: Number(q.get('start') ?? 0), end: Number(q.get('end') ?? motion.end * 0.8) } : undefined
  return (
    <div key={`${figure}-${mode}`}>
      <div style={{ width: mode === 'whole' ? width * 1.25 : width, height: width * (mode === 'whole' ? 1.25 : 1) * ratio }} className="review">
        <Guide3D figure={figure} pose={pose} range={range} normalEnd={normalEnd} side={side} finger={finger} edge={edge} />
      </div>
      <p style={{ font: '13px system-ui', color: '#5d6b78', margin: '4px 0 0' }}>
        {figure}, {mode}, {side} arm
      </p>
    </div>
  )
}

// ?mirror=1 draws the figures as a mirror image, as next to a mirrored camera preview.
createRoot(document.getElementById('root')!).render(
  <MirroredView.Provider value={q.get('mirror') === '1'}>
    <div style={{ padding: 12, display: 'flex', flexWrap: 'wrap', gap: 12 }}>
      {figures.flatMap((f) => modes.map((m) => item(f, m)))}
    </div>
  </MirroredView.Provider>,
)
