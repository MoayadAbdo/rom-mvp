import type { ModelName } from '../config'
import type { SideChoice } from '../features/elbow/pickSide'

interface Props {
  side: SideChoice
  onSide: (side: SideChoice) => void
  model: ModelName
  onModel: (model: ModelName) => void
  onSwitchCamera: () => void
}

export function Controls({ side, onSide, model, onModel, onSwitchCamera }: Props) {
  return (
    <div className="controls">
      <select value={side} onChange={(e) => onSide(e.target.value as SideChoice)}>
        <option value="auto">Arm: auto</option>
        <option value="left">Left elbow</option>
        <option value="right">Right elbow</option>
      </select>
      <select value={model} onChange={(e) => onModel(e.target.value as ModelName)}>
        <option value="heavy">Model: accurate</option>
        <option value="full">Model: fast</option>
      </select>
      <button onClick={onSwitchCamera}>Switch camera</button>
    </div>
  )
}
