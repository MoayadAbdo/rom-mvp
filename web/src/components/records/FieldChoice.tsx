import type { ReactNode } from 'react'

interface Props<T extends string> {
  legend: string
  name: string
  options: { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
  /** Words under the choice, e.g. what the picked type means. */
  help?: ReactNode
}

/** A labelled form field: one choice out of a few, drawn as a bar of buttons (radio buttons underneath). */
export function FieldChoice<T extends string>({ legend, name, options, value, onChange, help }: Props<T>) {
  return (
    <fieldset className="field">
      <legend className="field-label">{legend}</legend>
      <div className="segmented">
        {options.map((o) => (
          <label key={o.value}>
            <input type="radio" name={name} checked={value === o.value} onChange={() => onChange(o.value)} />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
      {help && <p className="field-help">{help}</p>}
    </fieldset>
  )
}
