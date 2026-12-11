import { HAND_OPTIONS, type HandsChoice } from '../../features/handtest/handChoices'
import { Segmented } from '../records/Segmented'

const LABEL = 'Hands to measure'

/** Which hands the hand test measures: three short choices side by side. */
export function HandsPicker({ value, onChange }: { value: HandsChoice; onChange: (value: HandsChoice) => void }) {
  return (
    <div className="field">
      <span>{LABEL}</span>
      <Segmented label={LABEL} name="hands" options={HAND_OPTIONS} value={value} onChange={onChange} />
    </div>
  )
}
