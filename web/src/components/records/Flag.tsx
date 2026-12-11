import { text } from '../../text'

/** Word badge for a limitation flag: never colour alone. */
export function Flag({ limited }: { limited: boolean | null }) {
  if (limited === null) return null
  return <span className={limited ? 'flag flag-limit' : 'flag flag-ok'}>{limited ? text.form.limited : text.form.normalFlag}</span>
}

/** Badge with any words: limited, normal, or none (a dashed edge, e.g. "Not measured yet"). */
export function WordBadge({ tone, children }: { tone: 'limit' | 'ok' | 'none'; children: string }) {
  return <span className={`flag flag-${tone}`}>{children}</span>
}
