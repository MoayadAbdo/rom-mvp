import { Wordmark } from './Wordmark'

/** The app's mark: a joint opening into its rows. */
export function BrandMark() {
  return (
    <svg className="brand-mark" width="26" height="22" viewBox="0 0 26 22" aria-hidden="true">
      <circle cx="4" cy="11" r="3.4" fill="var(--color-ink)" />
      <path d="M7.5,9.4 C11,9.4 11,3 15,3 L15,19 C11,19 11,12.6 7.5,12.6 Z" fill="var(--color-accent)" stroke="var(--color-accent-edge)" strokeWidth="0.8" />
      <path d="M16.5,3.6 H24 M16.5,11 H24 M16.5,18.4 H24" stroke="var(--color-ink)" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  )
}

/** The madaLense wordmark, or the mark and other words (the report's title); a link home when `href` is given. */
export function Brand({ href, children }: { href?: string; children?: string }) {
  const inner = children ? (
    <>
      <BrandMark />
      {children}
    </>
  ) : (
    <Wordmark />
  )
  return href ? (
    <a className="brand" href={href}>
      {inner}
    </a>
  ) : (
    <span className="brand">{inner}</span>
  )
}
