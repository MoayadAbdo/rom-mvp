/** A title someone typed in front of their name: "OT", "OTR" or "Dr". */
const TITLE_FIRST = /^(ot|otr|dr)\.?\s+/i
/** "OT", "OTR" or "OTR/L" written after the name, as therapists sign. */
const LETTERS_AFTER = /,?\s+(ot|otr)(\/l)?\.?$/i

/** The name alone, without a title in front or letters after it. */
export const bareName = (name: string) => name.trim().replace(TITLE_FIRST, '').replace(LETTERS_AFTER, '').trim()

/** The first name, for greetings: "Welcome, Lina". */
export const firstName = (name: string) => bareName(name).split(/\s+/)[0] ?? ''

/** As occupational therapists sign in writing: "Lina Haddad, OT". Letters they already wrote, such as "OTR/L", are kept. */
export function signedName(name: string): string {
  const trimmed = name.trim().replace(TITLE_FIRST, '')
  return LETTERS_AFTER.test(trimmed) ? trimmed : `${bareName(name)}, OT`
}
