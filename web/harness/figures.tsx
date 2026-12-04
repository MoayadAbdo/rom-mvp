// Visual review page: demo figures, large, at rest and showing a range.
// ?figures=forearm-sup,forearm-pron picks which; ?normal=80 sets the typical range drawn.
import { createRoot } from 'react-dom/client'
import { MoveGuide } from '../src/components/MoveGuide'
import type { Figure } from '../src/features/movements/types'
import '../src/index.css'

const q = new URLSearchParams(location.search)
// Typical end of each figure's range, for the faint arc.
const NORMAL: Partial<Record<Figure, number>> = { elbow: 150, 'finger-mp': 90, 'finger-pip': 100, 'finger-dip': 90, 'thumb-mp': 50, 'thumb-ip': 80 }
const ALL: Figure[] = ['elbow', 'shoulder-side', 'shoulder-front', 'finger-mp', 'finger-pip', 'finger-dip', 'thumb-mp', 'thumb-ip']
const figures = (q.get('figures')?.split(',') ?? ALL) as Figure[]
const normal = (f: Figure) => (q.get('normal') ? Number(q.get('normal')) : (NORMAL[f] ?? 180))
createRoot(document.getElementById('root')!).render(
  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 220px)', gap: 24, padding: 16 }}>
    {figures.map((f) => (
      <div key={f}>
        <MoveGuide figure={f} normalEnd={normal(f)} />
        <MoveGuide figure={f} normalEnd={normal(f)} range={{ start: 5, end: normal(f) - 10 }} />
        <MoveGuide figure={f} pose="end" />
      </div>
    ))}
  </div>,
)
