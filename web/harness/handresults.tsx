// Review page for the hand test's results, with made-up readings: ?tab is picked on the page.
// ?hands=right|both  ?missing=1 leaves a few joints unmeasured.
import { createRoot } from 'react-dom/client'
import { HandResults } from '../src/components/handtest/HandResults'
import '../src/components/handtest/handtest.css'
import '../src/index.css'
import type { HandReadings } from '../src/features/handtest/HandTestSession'

const q = new URLSearchParams(location.search)
const sample = (shift: number): HandReadings => ({
  flexion: {
    'index-mp': 85 - shift, 'index-pip': 102, 'index-dip': 76,
    'middle-mp': 90, 'middle-pip': 100 - shift, 'middle-dip': 69,
    'ring-mp': 86, 'ring-pip': 102, 'ring-dip': 76 - shift,
    'little-mp': 86, 'little-pip': 70, 'little-dip': 50,
    'thumb-mp': 48, 'thumb-ip': 75 - shift,
  },
  extension: {
    'index-mp': 8, 'index-pip': 7, 'index-dip': -1,
    'middle-mp': 11, 'middle-pip': 10, 'middle-dip': -1,
    'ring-mp': 7, 'ring-pip': 11, 'ring-dip': 1,
    'little-mp': 0, 'little-pip': 6, 'little-dip': -1,
    'thumb-mp': 2, 'thumb-ip': 5,
  },
  skipped: [],
})
const right = sample(0)
if (q.get('missing') === '1') {
  delete right.extension['middle-pip']
  delete right.extension['ring-dip']
}
// ?unsure=1: a joint whose readings only just settled
if (q.get('unsure') === '1') right.unsure = { flexion: ['middle-dip', 'ring-pip'], extension: [] }
const results = q.get('hands') === 'both' ? { right, left: sample(15) } : { right }

createRoot(document.getElementById('root')!).render(
  <main style={{ maxWidth: 760, margin: '0 auto', padding: 16 }}>
    <HandResults results={results} onRestart={() => location.reload()} />
  </main>,
)
