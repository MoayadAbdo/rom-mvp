import { useEffect, useId, useRef } from 'react'

interface Props {
  title: string
  /** What will be deleted, in words. */
  what: string
  keepLabel: string
  confirmLabel: string
  onKeep: () => void
  onConfirm: () => void
  busy?: boolean
  /** Shown when the last try failed. */
  problem?: string | null
}

/**
 * Asks before deleting, in place: names what goes and that it can't be undone. Focus moves to
 * "Keep", the safe choice, so Enter never deletes by accident; Escape keeps.
 */
export function ConfirmInline({ title, what, keepLabel, confirmLabel, onKeep, onConfirm, busy = false, problem }: Props) {
  const id = useId()
  const keep = useRef<HTMLButtonElement>(null)
  useEffect(() => keep.current?.focus(), [])
  return (
    <div
      className="confirm"
      role="alertdialog"
      aria-labelledby={`${id}-t`}
      aria-describedby={`${id}-w`}
      onKeyDown={(e) => {
        if (e.key === 'Escape') onKeep()
      }}
    >
      <p>
        <b id={`${id}-t`}>{title}</b> <span id={`${id}-w`}>{what}</span>
      </p>
      {problem && <p className="error">{problem}</p>}
      <div className="confirm-actions">
        <button ref={keep} type="button" className="button small" onClick={onKeep}>
          {keepLabel}
        </button>
        <button type="button" className="button small danger" onClick={onConfirm} disabled={busy}>
          {confirmLabel}
        </button>
      </div>
    </div>
  )
}
