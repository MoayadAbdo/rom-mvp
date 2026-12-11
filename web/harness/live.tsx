// Renders the real app (fed by Chrome's fake camera) and reports what the screen says.
import { createRoot } from 'react-dom/client'
import Root from '../src/Root'
import { onDeviceDeps } from '../src/app/deps'
import '../src/index.css'
import '../src/records.css'

const q = new URLSearchParams(location.search)
const name = q.get('name') ?? 'live'
const samples: string[] = []
const measure = q.get('measure') === '1'
const click = (label: string) =>
  [...document.querySelectorAll('button')].find((b) => b.textContent === label)?.click()

createRoot(document.getElementById('root')!).render(<Root deps={onDeviceDeps()} />)

const timer = setInterval(() => {
  const text = (document.querySelector('main') as HTMLElement | null)?.innerText ?? ''
  samples.push(text.replace(/\n+/g, ' | '))
  if (measure && samples.length === 10) click('Start measuring')
  if (measure && samples.length === 16) click('Stop')
  if (samples.length < 20) return
  clearInterval(timer)
  const video = document.querySelector('video')
  fetch(`http://127.0.0.1:5199/results/${name}`, {
    method: 'POST',
    body: JSON.stringify({ video: [video?.videoWidth, video?.videoHeight], samples }),
  })
}, 1000)
