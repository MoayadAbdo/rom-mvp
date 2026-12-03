import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './records.css'
import Root from './Root.tsx'
import { onDeviceDeps } from './app/deps'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root deps={onDeviceDeps()} />
  </StrictMode>,
)
