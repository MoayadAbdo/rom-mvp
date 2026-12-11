import { forwardRef, useEffect, useId, useRef, useState } from 'react'
import './rowMenu.css'

interface Props {
  /** The button's accessible name, e.g. "More for Rana Khalil". */
  label: string
  items: { label: string; onSelect: () => void }[]
}

/** A small "More" menu on a row: opens on click, closes on Escape, a click outside, or a choice. */
export const RowMenu = forwardRef<HTMLButtonElement, Props>(function RowMenu({ label, items }, ref) {
  const [open, setOpen] = useState(false)
  const id = useId()
  const box = useRef<HTMLDivElement>(null)
  const first = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!open) return
    first.current?.focus()
    const outside = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open])
  return (
    <div
      className="row-menu"
      ref={box}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && open) {
          e.stopPropagation()
          setOpen(false)
        }
      }}
    >
      <button ref={ref} type="button" className="button small quiet row-menu-button" aria-label={label} aria-haspopup="menu" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}>
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
          <circle cx="3" cy="8" r="1.5" />
          <circle cx="8" cy="8" r="1.5" />
          <circle cx="13" cy="8" r="1.5" />
        </svg>
        More
      </button>
      {open && (
        <div className="row-menu-list" role="menu" id={id} aria-label={label}>
          {items.map((item, i) => (
            <button
              key={item.label}
              ref={i === 0 ? first : undefined}
              type="button"
              role="menuitem"
              className="row-menu-item"
              onClick={() => {
                setOpen(false)
                item.onSelect()
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
})
