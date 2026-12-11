import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { EDGE, listAlign, listPlacement, scrollToShow } from '../features/select/listPlacement'
import { matchIndex, moveTo, selectAction, typedSoFar, type Typed } from '../features/select/selectKeys'
import './select.css'

export interface SelectOption<T extends string> {
  value: T
  label: string
}

interface Props<T extends string> {
  label: string
  /** Keep the label for screen readers only, where the row around it already says what it is. */
  hideLabel?: boolean
  options: SelectOption<T>[]
  value: T
  onChange: (value: T) => void
  /** Shown on the button while nothing is chosen. */
  placeholder?: string
  className?: string
}

const CLOSED = { up: false, end: false, maxHeight: 0, maxWidth: 0 }

/**
 * Pick one from a list: a button showing the choice and a frosted list under it (over it when there is no room).
 * Follows the ARIA select-only combobox pattern; focus stays on the button while the list is open.
 */
export function Select<T extends string>({ label, hideLabel, options, value, onChange, placeholder, className }: Props<T>) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const [place, setPlace] = useState(CLOSED)
  const root = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const typed = useRef<Typed>({ text: '', at: 0 })
  const chosen = options.findIndex((o) => o.value === value)
  const rowId = (i: number) => `${id}-option-${i}`

  const openAt = (i: number) => {
    setActive(i)
    setOpen(true)
  }
  const choose = (i: number) => {
    setOpen(false)
    if (options[i] && i !== chosen) onChange(options[i].value)
  }
  const pick = (i: number) => {
    choose(i)
    button.current?.focus()
  }

  // Open where the list fits, and keep it there while the page scrolls or the window changes size.
  useLayoutEffect(() => {
    if (!open) return
    const measure = () => {
      const b = button.current?.getBoundingClientRect()
      const l = list.current
      if (!b || !l || !root.current) return
      // The page's width without its scroll bar, so a wide list never runs under it.
      const pageWidth = document.documentElement.clientWidth
      const maxWidth = pageWidth - 2 * EDGE
      const rtl = getComputedStyle(root.current).direction === 'rtl'
      const { up, maxHeight } = listPlacement(l.scrollHeight, b.top, innerHeight - b.bottom)
      const end = listAlign(Math.min(l.offsetWidth, maxWidth), rtl ? b.right : pageWidth - b.left) === 'end'
      setPlace((p) => (p.up === up && p.end === end && p.maxHeight === maxHeight && p.maxWidth === maxWidth ? p : { up, end, maxHeight, maxWidth }))
    }
    const onScroll = (e: Event) => e.target !== list.current && measure()
    measure()
    addEventListener('resize', measure)
    addEventListener('scroll', onScroll, true)
    return () => {
      removeEventListener('resize', measure)
      removeEventListener('scroll', onScroll, true)
    }
  }, [open, options.length])

  // Keep the active row in view inside the list.
  useEffect(() => {
    const l = list.current
    const row = l?.children[active] as HTMLElement | undefined
    if (open && l && row) l.scrollTop = scrollToShow(row.offsetTop, row.offsetHeight, l.scrollTop, l.clientHeight)
  }, [open, active, place.maxHeight])

  // A press anywhere else closes the list without changing the choice.
  useEffect(() => {
    if (!open) return
    const away = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', away)
    return () => document.removeEventListener('pointerdown', away)
  }, [open])

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    const action = selectAction(e, open)
    if (!action) return
    // Tab picks the active row and lets the focus move on as usual.
    if (action === 'pickAndLeave') return choose(active)
    e.preventDefault()
    const from = open ? active : chosen
    if (action === 'open') return openAt(chosen >= 0 ? chosen : 0)
    if (action === 'close') return setOpen(false)
    if (action === 'pick') return pick(active)
    if (action === 'type') {
      typed.current = typedSoFar(typed.current, e.key, e.timeStamp)
      const hit = matchIndex(options.map((o) => o.label), typed.current.text, from)
      return openAt(hit >= 0 ? hit : Math.max(from, 0))
    }
    openAt(moveTo(action, from, options.length))
  }

  const listClass = ['select-list', place.up && 'up', place.end && 'end'].filter(Boolean).join(' ')
  return (
    <div ref={root} className={className ? `select ${className}` : 'select'}>
      <span id={`${id}-label`} className={hideLabel ? 'visually-hidden' : 'select-label'} onClick={() => button.current?.focus()}>
        {label}
      </span>
      <button
        ref={button}
        type="button"
        role="combobox"
        className="select-button"
        aria-labelledby={`${id}-label`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-activedescendant={open && active >= 0 ? rowId(active) : undefined}
        onClick={() => (open ? setOpen(false) : openAt(chosen >= 0 ? chosen : 0))}
        onKeyDown={onKeyDown}
        // Firefox still clicks on Space's key-up after its key-down was handled; stop that second toggle.
        onKeyUp={(e) => e.key === ' ' && e.preventDefault()}
        onBlur={() => setOpen(false)}
      >
        <span className="select-value">{chosen >= 0 ? options[chosen].label : (placeholder ?? '')}</span>
        <svg className="select-caret" viewBox="0 0 12 8" aria-hidden="true">
          <path d="M1.5 1.5 6 6l4.5-4.5" />
        </svg>
      </button>
      <ul
        ref={list}
        id={`${id}-list`}
        role="listbox"
        aria-labelledby={`${id}-label`}
        className={listClass}
        hidden={!open}
        style={place.maxWidth ? { maxHeight: place.maxHeight, maxWidth: place.maxWidth } : undefined}
        // Pressing a row must not take the focus off the button.
        onPointerDown={(e) => e.preventDefault()}
      >
        {options.map((o, i) => (
          <li
            key={o.value}
            id={rowId(i)}
            role="option"
            aria-selected={i === chosen}
            className={i === active ? 'active' : undefined}
            onPointerMove={() => i !== active && setActive(i)}
            onClick={() => pick(i)}
          >
            <span>{o.label}</span>
            {i === chosen && (
              <svg className="select-tick" viewBox="0 0 12 10" aria-hidden="true">
                <path d="M1.5 5.5 4.5 8.5 10.5 1.5" />
              </svg>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
