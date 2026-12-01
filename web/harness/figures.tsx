// Visual review page: every demo figure, large, at rest and showing a range.
import { createRoot } from 'react-dom/client'
import { MoveGuide } from '../src/components/MoveGuide'
import type { Figure } from '../src/features/movements/types'
import '../src/index.css'

const figures: Figure[] = ['elbow', 'shoulder-side', 'shoulder-front']
createRoot(document.getElementById('root')!).render(
  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 260px)', gap: 24, padding: 16 }}>
    {figures.map((f) => (
      <div key={f}>
        <MoveGuide figure={f} normalEnd={f === 'elbow' ? 150 : 180} />
        <MoveGuide figure={f} normalEnd={f === 'elbow' ? 150 : 180} range={{ start: 5, end: f === 'elbow' ? 140 : 165 }} />
      </div>
    ))}
  </div>,
)
