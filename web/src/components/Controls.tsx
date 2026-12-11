import type { ComponentProps, ReactNode } from 'react'
import { ENGINES, type EngineName } from '../config'
import { text } from '../text'
import { CameraControls } from './CameraControls'
import { Select } from './Select'

const ENGINE_OPTIONS = (Object.keys(ENGINES) as EngineName[]).map((name) => ({ value: name, label: ENGINES[name].label }))

interface Props {
  camera: ComponentProps<typeof CameraControls>
  engine: EngineName
  onEngine: (engine: EngineName) => void
  onSwitchCamera: () => void
  muted: boolean
  onToggleVoice: () => void
  /** Open the developer details at once (?dev=1). */
  dev: boolean
  /** More developer details, under the tracker menu (the frame readout, test settings). */
  children?: ReactNode
}

/** The camera and voice controls; the tracker menu and frame details sit behind "Advanced". */
export function Controls({ camera, engine, onEngine, onSwitchCamera, muted, onToggleVoice, dev, children }: Props) {
  return (
    <div className="controls">
      <button type="button" onClick={onSwitchCamera}>Switch camera</button>
      <CameraControls {...camera} />
      <button type="button" onClick={onToggleVoice} aria-pressed={!muted}>{muted ? 'Voice off' : 'Voice on'}</button>
      <details className="advanced" open={dev}>
        <summary>{text.measure.advanced}</summary>
        <div className="advanced-body">
          <Select label="Pose model" hideLabel options={ENGINE_OPTIONS} value={engine} onChange={onEngine} />
          {children}
        </div>
      </details>
    </div>
  )
}
