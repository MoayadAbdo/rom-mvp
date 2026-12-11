import '../../screens/patient.css'

export interface SegmentOption<T extends string> {
  value: T
  label: string
  /** Read out and shown on hover, e.g. the long name of "AROM". */
  title?: string
  disabled?: boolean
}

interface Props<T extends string> {
  /** What the choice is about, for screen readers. */
  label: string
  name: string
  options: SegmentOption<T>[]
  value: T
  onChange: (value: T) => void
}

/** One of a few options side by side (radio buttons, so arrow keys move between them). */
export function Segmented<T extends string>({ label, name, options, value, onChange }: Props<T>) {
  return (
    <div className="pp-seg" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <label key={o.value} title={o.title} className={o.disabled ? 'off' : ''}>
          <input type="radio" name={name} value={o.value} checked={o.value === value} disabled={o.disabled} onChange={() => onChange(o.value)} />
          <span>
            {o.label}
            {o.title && <span className="visually-hidden"> ({o.title})</span>}
          </span>
        </label>
      ))}
    </div>
  )
}
