interface Props {
  message: string
  onRetry: () => void
}

/** A model that failed to load, with a way to try again without leaving the page. */
export function LoadError({ message, onRetry }: Props) {
  return (
    <div className="readout dim load-error">
      <span>{message}</span>
      <button onClick={onRetry}>Try again</button>
    </div>
  )
}
