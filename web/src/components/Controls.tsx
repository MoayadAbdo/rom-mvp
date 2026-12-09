import type { ComponentProps } from 'react'
import { ENGINES, type EngineName } from '../config'
import { CameraControls } from './CameraControls'

interface Props {
  camera: ComponentProps<typeof CameraControls>
  engine: EngineName
  onEngine: (engine: EngineName) => void
  onSwitchCamera: () => void
  muted: boolean
  onToggleVoice: () => void
}

export function Controls({ camera, engine, onEngine, onSwitchCamera, muted, onToggleVoice }: Props) {
  return (
    <div className="controls">
      <select value={engine} onChange={(e) => onEngine(e.target.value as EngineName)} aria-label="Pose model">
        {Object.entries(ENGINES).map(([name, { label }]) => (
          <option key={name} value={name}>{label}</option>
        ))}
      </select>
      <button onClick={onSwitchCamera}>Switch camera</button>
      <CameraControls {...camera} />
      <button onClick={onToggleVoice} aria-pressed={!muted}>{muted ? 'Voice off' : 'Voice on'}</button>
    </div>
  )
}
