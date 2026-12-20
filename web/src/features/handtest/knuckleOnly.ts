import type { JointKey } from './handSteps'

/** A curl's middle and end joints bent less than this past their straight readings: only the knuckle bent. */
const MIDDLE_LEAST = 12

export const BEND_MIDDLE_TOO = 'Bend the middle of your finger too, if you can.'

/**
 * Was this finger curl read bent at the knuckle only? PIP + DIP under 12° past their straight readings
 * (a straight reading below 0, or none, counts as 0). On the owner's recording the right index locked
 * at 50/9/−4 this way; his seven full curls had PIP + DIP 20° or more past straight.
 */
export function knuckleOnly(needs: JointKey[], r: Partial<Record<JointKey, number>>, straight: Partial<Record<JointKey, number>>): boolean {
  const [, pip, dip] = needs
  if (needs.length !== 3 || !pip.endsWith('-pip') || !dip.endsWith('-dip')) return false
  const past = (k: JointKey) => (r[k] ?? 0) - Math.max(0, straight[k] ?? 0)
  return past(pip) + past(dip) < MIDDLE_LEAST
}
