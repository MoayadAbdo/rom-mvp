import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './records.css'
import Root from './Root.tsx'
import { onDeviceDeps } from './app/deps'
import { readSwitches, switchClasses } from './features/display/displaySwitches'
import './golden.css'
import './palette-navy.css'
import './palette-deep.css'
import './palette-sky.css'
import './palette-teal.css'
import './body-silhouette.css'

// Display switches for comparing the same screens with a layer on or off (?golden=1, ?palette=navy, ?body=silhouette).
document.documentElement.classList.add(...switchClasses(readSwitches(location.search)))

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root deps={onDeviceDeps()} />
  </StrictMode>,
)
