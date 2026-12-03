import { en, type Strings } from './en'

/** The language in use. Arabic would add ar.ts with the same shape and pick it here. */
export const text: Strings = en

document.documentElement.lang = text.lang
document.documentElement.dir = text.dir

const DAY = 24 * 60 * 60 * 1000

export const formatDate = (iso: string) =>
  new Intl.DateTimeFormat(text.locale, { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso))

export const formatShortDate = (iso: string) =>
  new Intl.DateTimeFormat(text.locale, { day: 'numeric', month: 'short' }).format(new Date(iso))

export const formatDateTime = (iso: string) =>
  new Intl.DateTimeFormat(text.locale, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(
    new Date(iso),
  )

/** "today", "2 days ago", in the current language. */
export function daysAgo(iso: string, now = new Date()) {
  const days = Math.round((new Date(now).setHours(0, 0, 0, 0) - new Date(iso).setHours(0, 0, 0, 0)) / DAY)
  return new Intl.RelativeTimeFormat(text.locale, { numeric: 'auto' }).format(-days, 'day')
}
