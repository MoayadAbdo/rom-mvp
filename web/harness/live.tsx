// Renders the real app (fed by Chrome's fake camera) and reports what the screen says.
import { createRoot } from 'react-dom/client'
import App from '../src/App'
import '../src/index.css'

const q = new URLSearchParams(location.search)
const name = q.get('name') ?? 'live'
const samples: string[] = []

createRoot(document.getElementById('root')!).render(<App />)

const timer = setInterval(() => {
  const text = (document.querySelector('main') as HTMLElement | null)?.innerText ?? ''
  samples.push(text.replace(/\n+/g, ' | '))
  if (samples.length < 20) return
  clearInterval(timer)
  const video = document.querySelector('video')
  fetch(`http://127.0.0.1:5199/results/${name}`, {
    method: 'POST',
    body: JSON.stringify({ video: [video?.videoWidth, video?.videoHeight], samples }),
  })
}, 1000)
